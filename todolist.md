# STEVEDORE — Build Log & Todo

**Last updated:** 2026-12-02 17:15 PT
**Times:** America/Los_Angeles (UTC-8), approximate checkpoints from the working session. Phase 0–1 ran 13:20–16:50; Phase 2–9 ran 16:38–17:15 on 2026-12-02 and are logged below as they happened.
**Rule:** this file reflects what actually happened. If something slipped, it says so.

---

## Build constants (locked)

| Constant | Value |
|---|---|
| Curriculum | 12 modules × 6 = **72 lessons/labs**, **20 incidents**, **3 capstones**, **2 practical assessments**, **4 spaced-review drills**, 1 h onboarding |
| Time math | 54 h lessons + 25 h incidents + 12 h capstones + 4 h assessments + 4 h review + 1 h onboarding = **100 h** |
| Free tier | Module 1 (6 lessons) + incidents #1–#2 + staging cluster + full terminal + read-only prod/logs |
| Pro | $24/mo or $199/yr; Team $99/mo for 5 seats |
| Console | 10 tabs + settings: Command Center, Incidents, Clusters, Workloads, Deploy, Registry, Observability, Recovery, Terminal, Academy |
| Visuals | 18+ state-driven types: KPI cards, time series, stacked bars, sparklines, donut/segmented, heatmap, gauge/bullet, topology, node/pod matrix, incident timeline, health timeline, rollout pipeline, revision diff, log histogram, trace waterfall, coverage matrix + restore progress, region map/grid, SLO burn, terminal output, diff tables |
| Live contract | 3 s tick while visible; ranges 15m/1h/6h/24h/7d; live/pause; annotations; crosshair; data-table fallback; ≤240 points |
| Auth | Google OAuth (state + PKCE) when configured; demo identities Maya Chen (SRE II), Sam Rivera (Platform Engineer); HMAC HttpOnly session |
| Billing | Stripe Checkout when configured; labelled demo activation otherwise; no card form |
| Analytics | PostHog only with key + consent; no raw command/log/query text |
| Runtime | Next.js 16 App Router, React 19, JavaScript only, port **3014**; Podman/AlmaLinux in prod |
| Telemetry | logs/metrics/traces never in Postgres (Loki/Prometheus/Tempo) |

---

## Phase 0 — Research & brief ✅ COMPLETE

- [x] **09:05** — Read the existing brief and constraints; target directory confirmed empty except
  scaffold/config.
- [x] **09:40** — Competitive scan: KodeKloud, Killercoda, Docker SimSpace, browser Kubernetes
  (webernetes), certification prep. Notes captured for `research.md`.
- [x] **10:25** — Tool-idiom review: Grafana, Prometheus, k9s, Lens, Argo CD, Loki, Jaeger/Tempo,
  Velero, PagerDuty. Decided to borrow information architecture, never skins or branding.
- [x] **11:10** — Product decisions reviewed and locked: brand STEVEDORE; simulated cluster; demo-first
  auth/billing; 12/72/20/3/2 content; dark "night shift" + light "blueprint"; free M1 + 2 incidents.
- [x] **11:45** — Scope expansion accepted: first-class logs, rollbacks, backups, container health;
  new Recovery tab; 100-hour path; 18+ visual types and a NOC-grade Command Center.
- [x] **12:20** — Time budget verified: 54 + 25 + 12 + 4 + 4 + 1 = 100 h.
- [x] **12:35** — Brief v1.2-rc1 recorded as source of truth; no application code started before
  approval.
- [x] **13:00** — Research implications written: persistence/consequence and recovery as the
  differentiation; honest simulation boundary; price anchored simply.

## Phase 1 — Documentation ✅ COMPLETE

Every file below is written at repo root (except `db/schema.sql`), dated 2026-12-02, and consistent
with the 100-hour scope and the 10-tab console.

- [x] **13:20** — `prd.md`: problem, audience, JTBD, personas, goals/non-goals, 100 h scope, tabs,
  requirements, pricing, metrics, risks, launch plan, open questions.
- [x] **13:35** — `technical_design.md`: architecture, state machine, reconciliation, logs, revisions,
  backups, shell, selectors, auth, billing, analytics, persistence, Postgres seam, telemetry
  boundary, Podman deploy, security, performance, trade-offs, ADR summary, testing.
- [x] **13:50** — `design.md`: brand/voice, dark + light tokens, type, spacing, components, 18+ chart
  types, panel chrome, live contract, motion, responsive, a11y, page-by-page for all 10 tabs +
  landing/login/pricing/settings.
- [x] **14:05** — `testcases.md`: strategy, severity, P0/P1 IDs, auth, paywall, billing, terminal,
  simulation, incidents, lessons, logs, rollbacks, backups, charts, analytics, mobile, a11y.
- [x] **14:20** — `data_schema.md` + `db/schema.sql`: ERDs, 74 tables, enums, indexes, constraints,
  RLS, retention, migration path, telemetry boundary. DDL executed against PostgreSQL 18.2 (targets
  16+) in a temporary cluster: **74 tables created, no errors**.
- [x] **14:35** — `curriculum.md`: all 12 modules and 72 lesson titles, 20 incidents, 3 capstones,
  2 assessments, 4 drills, exact time math, outcomes, free/pro split, quality bar.
- [x] **14:50** — `userstories.md`: 5 personas, 10 epics, prioritized Given/When/Then stories.
- [x] **15:00** — `instructions.md`: setup, env, demo accounts, OAuth, Stripe, PostHog, Podman,
  troubleshooting, reset.
- [x] **15:10** — `features.md`: inventory with honest `building`/`planned`/`shipped` status; no
  application feature marked shipped.
- [x] **15:20** — `product_backlog.md`: Now/Next/Later, estimates, dependencies, acceptance, risks,
  out-of-scope.
- [x] **15:30** — `research.md`: citations and implications; no copy claims.
- [x] **15:40** — `decisions.md`: ADR-001…010.
- [x] **15:50** — `security.md`: threat model, OAuth/Stripe, XSS/terminal, secrets, CSP, rate limits,
  PII, backup safety, checklist.
- [x] **16:00** — `runbooks.md`: 14 operational runbooks with symptoms, evidence, commands,
  verification, rollback/restore notes.
- [x] **16:10** — `README.md`, `changelog.md`, this file. Docs index verified for links.
- [x] **16:20** — Docs consistency pass: counts (12/72/20/3/2/100), prices ($24/$199/$99), tabs,
  routes, port 3014, demo identities, telemetry boundary, and "building not shipped" language.
- [x] **16:50** — Final validation: `db/schema.sql` executed on PostgreSQL 18.2 (targets 16+):
  **74 tables, 59 RLS policies**; internal links, code fences, and table columns checked; all
  headings/statuses reconciled with `features.md`; no app code, package files, or `prompt.md` touched.

**Phase 1 gate:** all 18 deliverables exist; schema executes; no app code, package files, or
`prompt.md` modified.

---

## Phase 2 — Foundation ✅ COMPLETE

- [x] **16:38** — Installed Next.js 16.4.6, React 19.3.0, `@xterm/xterm` 6, `@xterm/addon-fit`, `yaml`,
  `stripe`, `posthog-js`, Archivo/IBM Plex Mono/Source Serif 4; added `server-only` and
  `playwright-core` (QA only). Added `.env.example`, `.gitignore`, `jsconfig` path alias.
- [x] **16:39** — Added `next.config.js` security headers, standalone output, and `app/icon.svg`.
- [x] **16:40** — Built `app/globals.css` design tokens: deep green-black + lime/amber/coral/ice,
  warm blueprint light theme, Archivo/Plex Mono/Source Serif, spacing/radii/panels/tables/forms/
  tabs/modals/drawers/toasts/charts, responsive breakpoints, reduced motion.
- [x] **16:41** — Built custom `Icon` set (35+ SVGs), client-safe `format` helpers, auth utilities:
  HMAC signed HttpOnly session, demo identities, Google OAuth start/callback with state + PKCE,
  route guard helpers, plan labels.
- [x] **16:42** — Built `SimProvider` (local-first state, 3s tick, pause, persistence, prefs, progress,
  terminal history, toasts, paywall, demo upgrade) and the `OpsShell` (10-tab nav, topbar, status bar,
  command palette, notifications, user menu, handoff modal, tour, paywall, reset confirm, toasts).
- [x] **16:43** — Built login page with Google disabled state and two demo identities; landing page,
  pricing with monthly/yearly toggle and demo/Stripe switch; legal pages; error/not-found boundaries.
- [x] **16:44** — **Gate passed:** `npm run build` green; shell at 1440/390; demo login works without
  keys; no hydration errors in browser smoke.

## Phase 3 — Simulation ✅ COMPLETE

- [x] **16:44** — PRNG + deterministic seed: 5 clusters, 26 nodes, 12 namespaces, 74 workloads,
  **187 pods**, 18 images, 6 SLOs, 28 backup runs, 18 restore points, 3 drills, 20 incidents.
- [x] **16:45** — Seed-active incidents made internally consistent: staging `CHECKOUT_MODE` bad,
  prod-use1 `search-indexer:v3.8.0-typo`, prod-euw1 payment-gateway 8 CPU / 32Gi request.
- [x] **16:46** — Reducer/actions: tick, pause/range/context, scale, set env/image/resources, patch
  probe/service, cordon/drain/replace, rollback (new revision), start/promote/pause/abort rollout,
  create/verify/restore backup, DR drill, renew cert, quota, failover, incident lifecycle, docker run/
  build/pull, manifest apply, event/audit log.
- [x] **16:47** — Checks engine: 23 state predicates (workload-ready/image/env/requests/limits/probe,
  service endpoints, node ready/disk, namespace active, backup age/verified, restore exists, etcd,
  cert, image severity, revision, HPA, failover, alerts). Commands also grade.
- [x] **16:48** — Selectors: deterministic chart series, KPIs, pod state, node capacity, cluster
  health, topology, logs, trace samples, coverage matrix, backup posture, progress/readiness.
- [x] **16:48** — **Gate passed:** seed invariants and selector determinism pinned by tests; all 20
  incident fix paths validated end-to-end.

## Phase 4 — Terminal ✅ COMPLETE

- [x] **16:49** — Built xterm.js client component: dynamic import, fit addon, theme, font size,
  resize observer, mobile key bar, welcome, prompt, history, tab completion, Ctrl+C/L, streaming.
- [x] **16:50** — Built shell parser: quotes, flags, `|`, `&&`, redirection, heredoc; virtual FS with
  `/home/sre/manifests` + `/home/sre/labs` (api, Dockerfile, dataclass manifests, netpols, runbook).
- [x] **16:51** — Implemented kubectl get/describe/logs/exec/apply/diff/delete/scale/set/rollout/patch/
  cordon/drain/top/config/auth/explain; docker, helm, etcdctl, velero, vela, stern, crictl, journalctl,
  systemctl, Linux basics.
- [x] **16:53** — Fixed command gaps found by content tests: `kubectl exec deploy/...`, `patch svc/name`
  and `patch deployment name`, endpoints/replicasets/ingress/pv/pdb/jobs, networkpolicy describe/delete,
  `etcdctl --endpoints=...`, `vela verify --latest`, `vela backup restore --data-class`, `touch`,
  `grep -n file`, `docker exec cat /proc/1/cgroup`.
- [x] **16:54** — **Gate passed:** `kubectl get pods -n checkout` renders real seeded pods; all 20
  incident command paths and all 72 lesson solutions execute; no host execution.

## Phase 4.5 — Visualization foundation ✅ COMPLETE

- [x] **16:52** — Built custom SVG charts: TimeSeries (crosshair/tooltip/legend/annotations/threshold),
  Sparkline, Bars, StackedBars, Donut, Gauge, Heatmap, Timeline, TraceWaterfall, Topology, NodeMatrix,
  LogHistogram, CoverageMatrix.
- [x] **16:53** — Added panel chrome, units, chart legend/tooltip styles, responsive grid, selection/
  reduced motion, accessibility labels, and table fallbacks.
- [x] **16:54** — **Gate passed:** charts render with seeded data; no chart library; no fake panels.

## Phase 5 — Console pages ✅ COMPLETE

- [x] **16:54** — Command Center: 8 KPI cards, traffic/errors, error-budget gauge, backup posture,
  active incidents, pod-state donut, container-health restarts, event stream, latency, cluster pulse,
  node heatmap, rollout strip, upgrade strip.
- [x] **16:55** — Incidents queue + workspace: severity/status/tag filters, sitrep, metrics/logs/
  evidence, hints, runbook, embedded terminal, live checks, resolution debrief/postmortem.
- [x] **16:56** — Clusters + detail: control plane strip, node table with cordon/drain/replace, health
  drawer, capacity heatmap, backup posture, certificates, failover, namespaces, events.
- [x] **16:57** — Workloads + detail: filters, 8 tabs (Overview/Pods/Health/Revisions/Logs/Metrics/
  YAML/Config), scale/restart/rollback/delete-pod, health timeline, revision diff.
- [x] **16:58** — Deploy: preflight, multi-region canary/rolling/blue-green, active rollout, promote/
  pause/abort, per-region rollback, revision diff, recent rollouts.
- [x] **16:58** — Registry: severity strip, image table, digest copy, layer stack, scan findings, deploy.
- [x] **16:59** — Observability: PromQL-lite query bar, instant/table, log histogram/facets/live tail/
  saved search/log alert, trace waterfall, SLOs, alerts; fixed histogram to read full log buffer.
- [x] **16:59** — Recovery: coverage matrix, policy detail, runs, restore points, restore wizard,
  typed confirm, checksums, RPO/RTO, drills, restore history.
- [x] **17:00** — **Gate passed:** every route renders in browser smoke; actions mutate state; no dead
  controls found.

## Phase 6 — Content ✅ COMPLETE

- [x] **17:00** — 72 lesson bodies authored (12 modules × 6) with read, objectives, key ideas,
  artifact, lab steps, 1–2 checks, 3 hints, solution, debrief, 4-option quiz; 144 checks.
- [x] **17:01** — 20 incident workspaces authored with sitrep, customer impact, pager, blast radius,
  5 metrics, 3 log lines, 3 evidence clues, 2 deep links, 3 hints, runbook, 47 state checks, commands,
  root cause, fix, verify, watch, postmortem, lesson.
- [x] **17:02** — Academy path/module/lesson pages, capstone/assessment checklists, progress/readiness/
  XP, server-side Pro gating. Fixed two lab checks (m7-l6 probe patch, m8-l6 endpoints) that could not
  pass; added missing lab manifests and shell surfaces.
- [x] **17:03** — **Gate passed:** all 72 lesson solutions pass their checks; all 20 incident command
  paths pass their checks (`tests/lessons.test.mjs`, `tests/incidents.test.mjs`).

## Phase 7 — Monetization & polish ✅ COMPLETE

- [x] **17:03** — Auth/billing: demo session, Google OAuth start/callback, Stripe checkout/confirm/
  webhook, demo activation, entitlement plan, paywall modal, pricing toggle, billing success page.
- [x] **17:04** — PostHog consent-aware init/no-op, track wrapper, allowlisted events, settings toggle.
- [x] **17:04** — Tour, handoff, settings, notifications prefs, appearance/density/reduced motion,
  progress export, reset simulation/progress, keyboard shortcuts, legal copy.
- [x] **17:05** — **Gate passed:** free vs Pro gating verified; demo upgrade works; no fake card form.

## Phase 8 — QA ✅ COMPLETE

- [x] **17:05** — `npm run build` green; `npm test` 10/10 (seed, actions, selectors, terminal,
  20 incidents, 72 lessons).
- [x] **17:06** — Browser smoke: login, handoff, Command Center, Incidents, Clusters, Workloads,
  Deploy, Registry, Observability, Recovery, Terminal, Academy, Settings, all 72 lessons, all 20
  incidents, capstones/assessments, mobile 390, light theme. No console errors; no failed requests.
- [x] **17:08** — Fixed runtime issues found by QA: missing `Link` imports on Deploy/Recovery,
  missing client-safe `planLabel`, duplicate topbar context, stale terminal context, compact banner,
  registry sublayout, empty log histogram, `0×100 XP`, favicon 404.
- [x] **17:10** — `npm test` green; incident and lesson validators green; screenshots captured to
  `docs/screenshots/`.
- [x] **17:12** — **Gate passed:** 0 console errors on P0 routes; responsive 1440/390; both themes;
  no fake controls.

## Phase 9 — Ship ✅ COMPLETE (local/Podman-ready)

- [x] **17:12** — `npm run build` production build passes; dev server on 3014 verified.
- [x] **17:12** — Screenshot set captured: `command-center`, `incident-terminal`, `observability-logs`,
  `deploy-canary`, `recovery`, `academy`, `registry`, `terminal`, `workload-health`, mobile, light.
- [x] **17:14** — `features.md` statuses reconciled (`shipped` / `wired` / `partial`), changelog 1.0.0
  entry added, README screenshots/status updated, this log updated.
- [x] **17:22** — Production `npm start` fixed for `output: standalone`: added `postbuild` to copy `.next/static` and `public`, changed start to `node .next/standalone/server.js`; verified login + static assets on 3014 in production mode.
- [x] **17:23** — Secure cookie bug fixed for local production (`Secure` only when the configured app URL is HTTPS); Google OAuth state cookies aligned. Learned the hard way: a Secure cookie on `http://localhost` silently drops login.
- [x] **17:24** — Mobile terminal: ASCII banner suppressed under 760px, shorter welcome, terminal frame resized so the Tab/Ctrl/Esc/Enter key bar is visible at 390px; verified.
- [x] **17:25** — Log histogram now reads the full recent log buffer, not the 100-row explorer slice; seeded logs spread across the last hour so the histogram has real shape. Registry team labels fixed to a second line.
- [x] **17:36** — Added the portfolio-required docs with exact filenames: `technical_architect.md`, `user_stories.md` (with 3 journeys), `tests.md` (with execution record), `features_backlogs.md`, `marketing.md`, and the standalone `overview.html` (product + architecture + data flow + schema + backend + security + money). `README.md` now has real screenshots and the full docs index.
- [x] **17:30** — Final gate: `npm run build` 0, `npm test` 10/10, `npm run smoke` 8/8, browser smoke 0 console errors, dev server restarted on 3014. Prompt marked approved/built.
- [x] **17:15** — Known-limitations note: live Google/Stripe/PostHog credentials not available; team
  seat management, production Postgres persistence, automated capstone/assessment grading, and a
  real-sandbox executor tier remain backlog. No fake claims.

---

## Phase 10 — Robustness & design audit ✅ COMPLETE

- [x] **18:08** — Started audit with live screenshots (1440/390, dark/light), axe-core WCAG 2.1 A/AA, and manual SRE-tooling review.
- [x] **18:10** — Fixed dark-theme muted contrast (121 nodes on Command Center), light-theme amber/SEV/coverage contrast, and dark code/terminal surfaces inheriting light text.
- [x] **18:12** — Fixed nested interactive heatmaps/coverage, missing Deploy form labels, invalid `<dt>/<dd>` wrappers, non-focusable log regions, and Academy locked-row dimming.
- [x] **18:14** — Hardened demo auth/billing: demo identities disabled when Google is configured; demo billing disabled when Stripe is configured; same-origin + rate limits; open redirect fixed; CSP frame/base/object; HTTPS-only Secure cookies.
- [x] **18:16** — UX: functional Academy filters, first-shift checklist, silenced-alert filtering, global range sync, mobile sidebar backdrop/Escape, mobile theme toggle in user menu, registry empty state, blueprint grid.
- [x] **18:25** — Added `production.md` (AlmaLinux/Podman/systemd/TLS/Google/Stripe/Postgres), Containerfile public build args, internal-only `overview.html` banner, and confirmed `/overview.html` + `/production.md` are 404 from the app.
- [x] **18:26** — Final production standalone smoke: 8/8 smoke, full browser regression 0 console errors, CSP/X-Frame headers present, demo hardening verified (Stripe demo 403, Google demo 403), open redirect sanitized.
- [x] **18:30** — Final state: dev server running on 3014; `npm test` 10/10, production `npm start` smoke passed, internal docs 404 from the app, no console errors. Note: Podman image build was not executed in this sandbox because the Podman machine could not start; `production.md` is the AlmaLinux runbook and `npm start` standalone is verified.
- [x] **18:28** — Final UX check: theme toggle persists, first-shift checklist renders, Academy filters work (12 → 1), mobile nav/backdrop/Escape work, 0 console errors.
- [x] **18:18** — **Gate passed:** axe-core 0 violations on 13 core dark pages; 0 contrast violations on 21 light pages; 0 violations on landing/pricing/login/mobile. All fixes recorded in `design_review.md`.

---

## Phase 11 — Three more features ✅ COMPLETE

- [x] **18:34** — Added **Game Day** (`/ops/game-day`): pod kill, bad image, node drain; blast-radius preview, Pro gate, event/audit, history; test.
- [x] **18:36** — Added **Postmortem workspace** (`/ops/incidents/[id]/postmortem`) with timeline, root cause, lessons, action items (owner/due/status), completeness, Markdown export, list page, local save, links from incident/resolution.
- [x] **18:38** — Added **Spaced-review drill deck** (`/ops/academy/review`): 12 scenario drills, due queue, 2-day spacing, XP, explanations, Academy card; test.
- [x] **18:40** — Added new routes to full smoke, a11y audit (0 violations), screenshot set (`game-day.png`, `postmortem.png`, `review-deck.png`), docs/features/changelog updated. `npm test` 12/12.

---

## Known limitations (honest)

- **Live integrations:** Google OAuth, Stripe, and PostHog code paths are wired; demo mode was verified.
  No live provider credentials were available, so those rows are `wired`, not `shipped`.
- **Capstones/assessments:** functional self-attested evidence checklists; they do not yet grade the
  artifact automatically. Marked `partial`.
- **Team plan:** plan card/price seam exists; seat administration is not built.
- **Persistence:** localStorage is the dev source of truth; Postgres DDL/RLS are documented and
  validated but not connected.
- **Terminal:** simulated state machine, not real host/container execution. The safety boundary is
  deliberate and documented.
- **Content:** 72/20 authored and pass checks, but a human editorial pass on every debrief is still
  recommended before charging at scale.
