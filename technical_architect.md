# STEVEDORE — Technical Architect

**Version:** 1.1.0 · 2026-12-02
**Source:** [`prompt.md`](prompt.md) v1.2-rc1
**Scope:** the architecture of the local-first simulation console, the seams that make it a
production product, and the trade-offs behind both. This is the architecture companion to
[`technical_design.md`](technical_design.md); the design doc goes deeper on implementation and ADRs.

---

## 1. System shape

STEVEDORE is a stateful simulation client wrapped in a thin Next.js server. The browser owns the
simulated cluster; the server owns identity, entitlement, billing, and health. There is no database
in dev and no user-controlled execution anywhere.

```mermaid
flowchart LR
  subgraph Browser
    UI[React 19 console<br/>10 tabs + settings]
    CTX[SimulationProvider<br/>useReducer + context]
    SEL[Pure selectors<br/>series/topology/health/coverage]
    SHELL[xterm.js Shell<br/>tokenizer → parser → registry]
    LS[(localStorage<br/>stevedore:v1:*)]
    UI --> SEL --> CTX
    UI --> SHELL --> CTX
    CTX <--> LS
  end
  subgraph Next.js 16 server
    MW[Route guards]
    AUTH[/api/auth/*<br/>OAuth + demo session/]
    BILL[/api/billing/*<br/>checkout, portal, webhook/]
    ENT[/api/entitlement/*<br/>server-gated content/]
    HEALTH[/api/health/]
  end
  subgraph External optional
    G[Google OAuth]
    S[Stripe]
    P[PostHog]
  end
  UI -->|signed HttpOnly cookie| MW
  AUTH --> G
  BILL --> S
  UI -->|consent-aware, no raw input| P
```

**Hard constraints**

- Next.js 16 App Router, React 19, JavaScript only (`.js`/`.jsx`), Node ≥20.9.
- CSS Modules + global tokens. No Tailwind, no UI kit, no chart library, no animation library.
- Domain port **3014** for dev and start, to avoid sibling apps.
- `npm run dev` must work with no Postgres, no Google keys, no Stripe keys, no PostHog key.
- No host or remote cluster execution. Ever.

## 2. Route and rendering architecture

| Layer | Location | Rendering | Notes |
|---|---|---|---|
| Public | `app/(public)/page.js`, `pricing`, `login`, `legal/*` | Server components + small client islands | Landing uses a static but state-driven preview |
| Console shell | `app/ops/layout.js` | Server guard, client providers | Session checked server-side; redirect to `/login?next=` |
| Console pages | `app/ops/**` | Client components under server layout | Simulation is client-only; data reads via context/selectors |
| API | `app/api/**` | Route handlers (Node runtime) | Auth, billing, entitlement, health |
| Terminal | `components/terminal/*` | `dynamic(..., { ssr:false })` | xterm touches `window`; lazy-loaded |
| Heavy charts | `components/charts/*` | Client, memoized | Pure SVG; no SSR-only data |

Server/client boundary rules:

1. Entitlement is decided on the server for paid lesson/incident routes. Paid content is omitted
   from the server payload, not hidden with CSS.
2. Simulation state never crosses to the server. API handlers validate input with a small local
   validator, cap body size, and never shell out, read arbitrary files, or fetch user URLs.

## 3. Simulation state machine

### 3.1 State tree

```js
// lib/sim/state.js — top-level slices; every slice is immutable and versioned
{ version, seed, clock, tick, paused, speed,
  regions, clusters, nodes, namespaces, workloads, pods, containers, services,
  ingresses, configMaps, secrets, hpa, pvcs, volumeSnapshots,
  images, releases, alerts, events, incidents, slos, teams,
  deploymentRevisions, rollouts, changeFreezes, healthChecks, containerStates, oomEvents,
  logSources, logEntries, logVolume, backupPolicies, backupRuns, restorePoints, restoreJobs,
  drDrills, auditLogs, notifications, metrics, progress, ui }
```

### 3.2 Tick loop

One reducer owns time. Nothing else advances the world.

```mermaid
sequenceDiagram
  participant T as setInterval (3s, visible only)
  participant R as reducer(TICK)
  participant M as metrics/health/logs/rollouts/backups
  participant S as selectors
  participant U as panels (per-panel subscriptions)
  T->>R: { type: 'TICK', dtSeconds }
  R->>M: reconcile pods → run probes → append logs → advance rollouts
  M->>M: append ring-buffer point, fire alerts, due backups, escalate incidents
  R-->>S: new immutable state (structural sharing)
  S-->>U: chart-ready series (≤240 points after downsample)
  U-->>U: memo compare; only changed panels re-render
```

- Interval is 3 s (± tick drift corrected by simulated clock, not wall clock).
- `document.visibilityState === 'hidden'` pauses the interval; on return, one catch-up tick with a
  capped delta (no 4-hour backlog).
- `paused` freezes time; the tick still returns the same state and all panels show "paused".
- A seeded `mulberry32` PRNG lives in state (`seed` + `tick` + stream id); **no `Math.random()`** in
  sim or UI. Same seed and same action sequence reproduce screenshots and tests.
- Actions are pure: `(state, action) => { state, events, diff, output? }`. Events and diffs are
  appended once, so UI animation and audit entries derive from the same transition.

### 3.3 Reconciliation

`reconcileWorkload(state, workloadId)` is deliberately narrow:

1. Compare desired replicas to pods owned by the current ReplicaSet hash.
2. Create pods on schedulable nodes (requests ≤ allocatable, taints/affinity/quota respected);
   otherwise mark `Pending` with a condition and event.
3. Advance pod lifecycle: `Pending → ContainerCreating → Running` (probes gate readiness) or
   terminal `Failed/Completed`.
4. Simulate container state from image health + env/probe correctness. CrashLoopBackOff restart
   backoff grows 10s → 20s → 40s → 80s → 160s → 300s cap, with `lastState.terminated` preserved.
5. OOM: memory usage crossing the limit produces `OOMKilled`, exit 137, an `oomEvents` entry, and a
   health-timeline marker.
6. Readiness failure removes the pod from Service endpoints; liveness failure restarts it; startup
   failure gates the others. Emit events (`Scheduled`, `Pulled`, `Started`, `BackOff`, `Unhealthy`,
   `Killing`, `Evicted`), capped at 500 per cluster.

### 3.4 Revisions and rollback semantics

- Every template change creates a `deploymentRevisions` row (revision, image, template hash,
  replicas, change cause, author, timestamp, status).
- A rollback **creates a new revision** whose template equals the target revision. History is never
  rewritten. The UI shows "revision 15 ≈ revision 12".
- Rollback preflight checks: target exists, image still in registry, schema-migration annotation
  warns, PDB impact, in-flight rollout state. Unsafe conditions block with an explanation.
- Verification is state-based: desired revision active, pods ready, probes passing, 5xx below
  threshold for 2 ticks, no new OOMs, and a `rollback.verified` audit entry.

### 3.5 Logs

- `logSources` = per pod/container, including `previous` buffers for terminated containers.
- Ring buffer: 2,000–5,000 lines per active source, hard cap on total memory (~2MB persisted, with
  logs truncated/dropped first on persistence).
- Each line: `{ id, ts, source, pod, container, stream, level, message, fields, traceId, requestId,
  previous }`.
- Lines are generated from templates seeded by the sim; error fingerprints (timeout, refused, OOM,
  502) are attached to incidents so a search finds the failing line.
- `logs -f` streams appended lines through an async iterator with backpressure; `--previous` reads
  the previous buffer or returns the honest empty message.
- Retention is simulated (7 days); the retention banner computes volume/day and % of ingest budget
  from `logVolume` selectors, not constants.
- Log pipeline incident (#11) uses a `logDropRate` modifier: lines are dropped at generation, gaps
  appear in the histogram, and a `log-pipeline.dropped` event is emitted.

### 3.6 Backups and restore

State machines, not toasts:

- `backupRuns`: `queued → running → verifying → succeeded | failed | partial`. Duration and size are
  derived from scope; progress is visible. A failed run carries `errorCode`
  (`snapshot-driver-timeout`, `objective-store-auth`, `quota-exceeded`) and a log link.
- `restorePoints`: computed `checksum` (deterministic hash of scope + snapshot counter), `verified`,
  `immutable`, `sizeBytes`, `dataClass`, `scope`.
- Restore job: `preflight → awaiting-confirmation → restoring → verifying → succeeded | partial |
  failed`. Preflight checks pod capacity, version compatibility, namespace conflicts, PDB, and
  whether the point is verified. Verification compares object counts and checksums, then runs a
  simulated smoke check.
- `etcdctl snapshot restore` and `velero restore create` call the same action creators as the UI.
  There is one recovery model; the terminal is another view of it.

### 3.7 Persistence

- Key namespace: `stevedore:v1:sim`, `:progress`, `:prefs`, `:history`, `:tour`.
- Save is throttled (1 s trailing) and only the diffable state; logs are stored capped (last 250
  lines per source) and regenerated deterministically on load. Total budget <2MB.
- `version` field gates migrations; unknown/newer version → backup snapshot + reset with a clear
  message, never a crash loop.
- Reset simulation clears `:sim`, `:progress`, recovery objects, and terminal history; auth cookie
  is untouched.
- SSR safety: state initializes from the seed on the server/first paint, then hydrates from
  localStorage behind a `mounted` gate to avoid mismatch.

## 4. Shell architecture

```mermaid
flowchart LR
  IN[keystrokes] --> TOK[tokenizer<br/>quotes, escapes, heredoc, pipes, &&]
  TOK --> PAR[parser<br/>argv + flags + redirection]
  PAR --> REG[command registry]
  REG --> K[kubectl] & D[docker] & H[helm] & E[etcdctl/velero/crictl] & L[linux/text]
  K & D & H & E & L --> ACT[sim actions / selectors]
  ACT --> OUT[structured output<br/>text + ANSI spans + exit code]
  OUT --> REN[renderer → xterm]
  OUT --> STREAM[async stream for -f / --watch / port-forward]
```

- **Pure core:** tokenizer, parser, command functions, and renderer are importable in Node. The
  Node test suite exercises commands without a browser or xterm.
- **Registry:** each command declares `name`, `subcommands`, `flags`, `help`, `run(ctx, args)`.
  `help` is generated from the registry, so an undocumented command is not listed.
- **Completion:** command → subcommand → resource kind → resource names → namespaces → labels →
  virtual paths. Backed by indexed selectors, not full scans.
- **Virtual FS:** in-memory tree seeded per lab; `apply -f`, `cat`, heredoc, redirection write to it.
  Manifests parse with `yaml`; validator errors mimic kubectl shape (`apiVersion`, `kind`,
  `metadata.name`, indentation, unknown fields as warnings).
- **Streams:** `logs -f`, `get --watch`, `port-forward` register cancellable subscriptions on the
  sim tick; Ctrl+C cancels. A stream that outlives unmount is cancelled in the terminal cleanup.
- **Safety:** every output string is sanitized (strip control sequences except our ANSI subset,
  cap line length) before xterm writes it. No `eval`, no `Function`, no network, no host paths.
  Resource names and arguments are looked up, never interpolated into a shell.
- **History:** localStorage, capped 500 entries, deduped consecutive duplicates, Ctrl+R search.
- **Accessibility:** xterm `screenReaderMode` when `prefers-reduced-motion`/screen reader is
  indicated, `aria-live` polite announcements for command completion, high-contrast theme.

## 5. Chart and query layer

### 5.1 Selector contract

```js
// lib/viz/selectors.js
series(state, { metric, filters, range, step })
// → { points: [{ t, v }], unit: 'req/s', label, series: [{ id, label, color, points }],
//     annotations: [{ t, kind, label, ref }], domain, thresholds }
```

Rules: selectors are pure, memoizable, unit-carrying, and return already-downsampled data
(≤240 points). Components never filter, aggregate, or invent points. Range → step mapping:
15m/5s, 1h/15s, 6h/60s, 24h/5m, 7d/30m, clamped to available buffer length. Downsampling uses
min/max-per-bucket for latency and last-per-bucket for counts so spikes survive; tests pin both.

Other selectors: `topology(state)`, `healthTimeline(state, podId)`, `coverageMatrix(state)`,
`revisionDiff(a, b)`, `burnRate(state, sloId)`, `logHistogram(state, filters)`, `traceWaterfall(id)`.

### 5.2 Charts

Custom SVG primitives sharing `scales.js`, `ticks.js`, `useCrosshair`, `Tooltip`, `Legend`,
`AnnotationLayer`, `Panel`. Each chart gets `role="img"` + `aria-label`, plus a "view as table"
toggle that renders the same selector output as a semantic table. Canvas is allowed only for the
node/pod matrix and topology if SVG cell counts exceed ~1,500; the same selector data feeds both.

### 5.3 Query parsers

Two small, testable parsers — no library, no eval:

- **PromQL-lite:** `metric{label="value", label=~"re"}` with `rate(...[5m])`, `increase(...[1h])`,
  `sum|avg|min|max`, `by (label)`, comparisons `> < >= <=`. Produces an AST evaluated against
  selector output. Errors carry position + expectation ("expected `}` after label matcher").
- **Log query:** `level:error service:checkout-api "timeout" -"healthz"` with quoted phrases,
  negation, field filters, and implicit AND. Produces a predicate over log entries. Parsed query
  text is never sent to PostHog.

Both expose `parse()`, `autocomplete()`, `explain()`; tests cover unbalanced quotes/braces, empty
and huge input, and unicode.

## 6. Auth and session

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as /api/auth/google/*
  participant G as Google
  B->>A: GET (state + PKCE verifier in HttpOnly cookie)
  A->>G: redirect with code_challenge
  G->>A: /api/auth/google/callback?code&state
  A->>A: verify state, exchange code server-side
  A->>G: userinfo (sub, email, name, picture)
  A->>B: Set-Cookie stevedore_session (HMAC-SHA256, HttpOnly, 7d, SameSite=Lax, Secure in prod)
```

- Session payload: `{ v, sub, email, name, picture, role, plan, orgId, iat, exp, jti }`, base64url
  JSON + HMAC-SHA256 with `AUTH_SECRET` (min 32 chars in production; demo fallback only in dev).
- No JWT library; Node `crypto.timingSafeEqual` verification. `plan` in the cookie is a cache;
  server-side entitlement check re-derives from the signed cookie and rejects tampered/expired.
- Demo identity: `POST /api/auth/demo` with `{ identity: 'maya' | 'sam' }`; same signed cookie with
  `plan: 'free'` and `demo: true`. `/ops/*` guard in `app/ops/layout.js`; `next` is same-origin only.
  Sign-out deletes the cookie. Rotating `AUTH_SECRET` invalidates all sessions by design; production
  adds server-side session records and revocation.

## 7. Billing and entitlement

- `POST /api/billing/checkout` validates plan + interval against env price IDs and creates a hosted
  Stripe Checkout Session; no card data touches our app. `POST /api/billing/webhook` verifies the
  raw body with `STRIPE_WEBHOOK_SECRET`, handles the four subscription events, and is idempotent by
  Stripe event ID (`stripe_events` in production, in-memory LRU locally).
- `GET /api/billing/success` — retrieves the session server-side, verifies `payment_status === 'paid'`
  and metadata `plan`, sets entitlement cookie, renders receipt summary.
- Entitlement cookie: separate signed `stevedore_ent` with `{ plan, interval, seats, exp, source:
  'stripe' | 'demo' }`. `source: demo` is always labelled "demo activation" in the UI.
- Source of truth: subscription status (production Postgres) → entitlement → UI. Never a mutable
  boolean the client can set. In local mode the signed cookie is the source of truth, which is
  acceptable because there is no real tenant data to protect.
- Gate function `requireEntitlement(plan, feature)` runs on the server for lesson/incident payloads
  and on the client only for affordance (lock badges). Free content never includes paid solutions.

## 8. Analytics

- `posthog-js` lazy import after consent; no key = no-op; `NEXT_PUBLIC_POSTHOG_KEY` absent in dev by
  default.
- Single `track(event, props)` wrapper enforces an allowlist of event names and property keys. Raw
  command text, log lines, search queries, emails, and backup contents are rejected at the wrapper.
- `terminal_command_run` sends `{ family, subcommand, exitOk }` only; `log_search_run` sends
  `{ hasFilters, lengthBucket }` only. Respect DNT + the settings toggle; identify by opaque
  session/org id, not email. The event list is canonical in this doc and `security.md`.

## 9. Local-first and the Postgres seam

Repository interfaces keep the swap additive:

```js
createRepos({ mode }) → { users, orgs, memberships, progress, attempts, checks,
  incidents, evidence, backups, restorePoints, restoreJobs, drills,
  audit, featureFlags, savedSearches, logAlertRules }   // lib/repos/index.js
```

- **local:** reads/writes localStorage + seeded sim; no network.
- **postgres:** server-only implementation using `pg` (not yet a dependency), called from route
  handlers; RLS via `SET LOCAL app.org_id`. The client keeps the simulation; progress syncs in
  batches when authenticated.
- Schema is multi-tenant (`org_id`) from day one; see [`data_schema.md`](data_schema.md) and
  [`db/schema.sql`](db/schema.sql).
- Migration path: (1) read-through local, (2) write-through with last-write-wins on
  `updated_at`, (3) Postgres authoritative for progress/entitlement, sim state remains local.
- **Telemetry boundary:** logs, metrics, traces are **not** stored in Postgres. Production uses
  Loki (logs), Prometheus (metrics), Tempo/Jaeger (traces), object storage for backups. Postgres
  keeps metadata: sources, saved searches, alert rules, retention policy, trace-ID links, audit.

## 10. Deployment (Podman / AlmaLinux)

- Multi-stage `Containerfile`: `node:22-alpine` build (`npm ci && npm run build`) and runtime with
  `NODE_ENV=production`, non-root user, `npm start` on 3014; `HEALTHCHECK` hits `/api/health`.
- Podman run/compose with an env file, read-only rootfs where practical, no host network, no docker
  socket. TLS terminates at Caddy/nginx; headers are mirrored there. Logs go to stdout/journald.
- One instance is enough; the app is stateless and scales horizontally once sessions live in
  Postgres. Rollback = previous image tag; `NEXT_PUBLIC_*` changes require a rebuild.

## 11. Security design

Detailed in [`security.md`](security.md). Key invariants:

- No host execution, URL fetch, or filesystem access from commands; terminal/log/event output is
  sanitized and never rendered as HTML.
- Strict CSP (`script-src 'self'` + PostHog/Stripe only when configured, no `unsafe-eval`,
  `frame-ancestors 'none'`); cookies are `HttpOnly`, `SameSite=Lax`, `Secure` in prod, HMAC constant-time.
- Rate limits: auth 10/min/IP, checkout 5/min/IP, entitlement 30/min/IP, webhook 100/min (plus
  Stripe signature). Body caps: 16KB for JSON APIs, 256KB for webhook.
- Secrets only in server env; `NEXT_PUBLIC_*` limited to URL, PostHog key/host.
- Error responses never echo stack traces or env values.

## 12. Performance

- Route-level code splitting; xterm/log explorer/topology/trace waterfall lazy; selectors memoized by
  `(state.tick, params)` with per-panel subscriptions.
- SVG charts capped at 240 points; tables virtualized beyond 100 rows; log rows windowed.
- Fonts self-hosted, `font-display: swap`, preload only Archivo 600 and Plex Mono 400; PostHog
  loads after interaction/idle. Persistence is throttled and size-capped, off the tick path.
- Budgets: initial JS ~250KB gzip; LCP <2.5s warm local; tick-to-paint <100ms; no >50ms long tasks
  in the tick handler (measured with PerformanceObserver in dev).

## 13. Trade-offs

| Decision | Gain | Cost | Mitigation |
|---|---|---|---|
| Simulated cluster, not real | Safe, cheap, deterministic, deployable anywhere | Less fidelity than a real API server | Faithful state/errors; executor seam documented |
| Custom SVG charts | Full design control, no theme fight, small runtime | More code and a11y work | Shared primitives, selector tests, table fallback |
| Single reducer for all sim state | Charts and terminal cannot drift | Reducer complexity, large state object | Module split, pure actions, invariants tests |
| Demo-first Stripe | Launch without keys | Demo entitlement not a real payment | Labelled demo, server verification when live |

## 14. ADR summary

Full records in [`decisions.md`](decisions.md).

| ADR | Decision | Status |
|---|---|---|
| 001 | Simulated cluster state machine; no host execution | Accepted |
| 002 | Local-first persistence with a Postgres seam | Accepted |
| 003 | Next.js 16 App Router + React 19 in JavaScript | Accepted |
| 004 | Custom SVG charts, no chart library | Accepted |
| 005 | Custom Google OAuth + HMAC cookie session, no Auth.js | Accepted |
| 006 | Demo-first Stripe, env-activated | Accepted |
| 007 | Telemetry boundary: logs/metrics/traces outside Postgres | Accepted |
| 008 | 100-hour scope: 12/72/20/3/2 | Accepted |
| 009 | 10 tabs + settings information architecture | Accepted |
| 010 | Design from scratch, no sibling-app inspiration | Accepted |

## 15. Testing

- `node --test tests/*.test.mjs` for pure modules: PRNG determinism, reconciliation, probe state
  transitions, OOM/exit codes, revision creation/rollback, log retention and `--previous`, backup
  checksum/verify/restore preflight, coverage matrix, selector downsampling, both query parsers,
  shell tokenizer/parser and representative commands, entitlement gate.
- Route smoke script (`npm run smoke`) asserts public routes 200, `/ops` redirects unauthenticated,
  demo login sets a cookie, `/api/health` shape.
- Component/manual matrix in [`testcases.md`](testcases.md): P0/P1, auth, paywall, terminal,
  simulation, incidents, lessons, logs, rollbacks, backups, charts, billing, analytics, mobile.
- Visual/responsive checks at 1440/1024/768/390; keyboard-only and reduced-motion passes.
- CI-shaped local gate: `npm run build` and `npm test` must pass before any "done" claim.


---

## 20. Implementation snapshot (v1.0.0)

- **Runtime:** Next.js 16.4.6 / React 19.3.0, JavaScript only, port 3014.
- **Simulation:** 5 clusters, 26 nodes, 187 pods, 74 workloads, 20 incidents, 6 SLOs, 18 images,
  28 backup runs, 18 restore points, 3 drills, 0 host execution.
- **Verification:** `npm run build` green; `npm test` 10/10; full browser smoke across 72 lessons,
  20 incidents, all tabs, mobile 390, both themes; no console errors.
- **Not connected:** Postgres, live Google OAuth, live Stripe, live PostHog. Code paths and schema
  seams exist; demo mode is the tested path. See `features.md` and `todolist.md`.
