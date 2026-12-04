# STEVEDORE — Architecture Decision Records

**Version:** 1.0.0 · 2026-12-02
**Status:** ADR-001…010 accepted by the founder on 2026-12-02.
**Rule:** an ADR records a decision that is expensive to reverse. Changing one requires a new ADR
that supersedes it, plus an entry in [`changelog.md`](changelog.md). Product scope changes also
update [`features.md`](features.md) and [`product_backlog.md`](product_backlog.md).

| ADR | Decision | Status |
|---|---|---|
| 001 | Simulated cluster state machine, no host execution | Accepted |
| 002 | Local-first persistence with a Postgres seam | Accepted |
| 003 | Next.js 16 App Router + React 19, JavaScript only | Accepted |
| 004 | Custom SVG charts, no chart library | Accepted |
| 005 | Custom Google OAuth + HMAC cookie session | Accepted |
| 006 | Demo-first Stripe, env-activated | Accepted |
| 007 | Telemetry boundary: logs/metrics/traces outside Postgres | Accepted |
| 008 | 100-hour curriculum scope (12/72/20/3/2) | Accepted |
| 009 | 10 tabs + settings information architecture | Accepted |
| 010 | Design from scratch, no sibling-app inspiration | Accepted |

---

## ADR-001 — Simulated cluster state machine, no host execution

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** The product promise is operational judgment: run commands, change state, see
consequences. A real `kubectl`/`docker` shell needs a privileged server, a container runtime, a
Kubernetes cluster, per-user isolation, timeouts, and cleanup. That is a large security and cost
surface, and it cannot run statelessly inside a Next.js deployment. The learning value is the
consequence model, not root access.

**Decision.** Implement a deterministic, tick-based simulation of a multi-region platform. The
terminal is a pure interpreter over simulation state: tokenizer → parser → command registry →
renderer. No command executes on the host, reaches the network, or reads real secrets. The product
says "simulated cluster" in the status bar, terminal banner, and recovery copy.

**Consequences.**
- Safe by construction: no RCE class, no per-user containers, near-zero marginal cost, works offline.
- Reproducible screenshots and tests via seeded PRNG.
- Fidelity is a subset: some kubectl flags, CRDs, admission, and real image pulls are out.
- A learner could over-trust simulated output; copy must state the boundary.
- The shell is designed so a future executor (gVisor/Firecracker behind a queue) can replace the
  local engine without rewriting the UI. That tier is **not** built now.

**Alternatives rejected.** Real cluster per user (cost/isolation/ops); shared cluster with
namespaces (noisy neighbours, destructive actions); hosted killercoda-style VMs (infra, time limits,
not persistent).

---

## ADR-002 — Local-first persistence with a Postgres seam

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** `npm run dev` must work from a clean clone with no database. The commercial product
needs accounts, cross-device progress, entitlements, and audit. Building the database first would
slow the build and make local setup fragile; never designing it would force a rewrite.

**Decision.** Local-first: simulation, progress, preferences, and terminal history live in
`localStorage` under `stevedore:v1:*`, with a schema version, migrations, and a reset path. Server
routes handle auth, entitlement, Stripe, and health only. Production schema is authored now
([`db/schema.sql`](db/schema.sql)) and repository interfaces (`lib/repos/*`) keep the swap additive.

**Consequences.**
- Zero-setup dev; fast iteration; no migration treadmill during the build.
- No cross-device progress, no server-side revocation, no real multi-user until Postgres lands.
- localStorage size caps and corruption are real failure modes; bounded buffers and version-reset
  are mandatory.
- Progress export/import exists as the bridge; the migration path is documented in
  [`data_schema.md`](data_schema.md) §10.

**Alternatives rejected.** Postgres in dev (breaks the zero-service requirement); IndexedDB
(overkill for the payload, more complex migrations); server-authoritative state from day one
(premature, slow, costly).

---

## ADR-003 — Next.js 16 App Router + React 19, JavaScript only

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** The app is a dashboard-heavy SPA behind a small server surface, deployed as a Node
server on Podman/AlmaLinux. The portfolio convention is Next.js App Router; the brief requires
JavaScript, not TypeScript.

**Decision.** Next.js 16 App Router, React 19, `.js`/`.jsx` only. Server components for public pages
and route guards; client components for the console and simulation. CSS Modules + global tokens. No
TypeScript build step, no UI kit, no chart library, no animation library.

**Consequences.**
- Fast iteration, small dependency surface, matches deployment target.
- Fewer compile-time guarantees: public module APIs need JSDoc, tests, and runtime validation.
- Server/client boundary must be explicit: simulation never crosses the network; xterm is
  client-only and lazy.
- Next.js public env vars are build-time; changing `NEXT_PUBLIC_*` requires a rebuild.

**Alternatives rejected.** TypeScript (brief says JS; adds build friction); Vite SPA (loses the
server auth/entitlement route model); Remix/Astro (no advantage here).

---

## ADR-004 — Custom SVG charts, no chart library

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** The console needs 18+ state-driven visual types with one design language, crosshair,
annotations, panel chrome, downsampling, keyboard data tables, and reduced-motion behaviour. Chart
libraries bring default themes, bundle weight, and API fights that would undermine a distinct
identity.

**Decision.** Build chart primitives in SVG with shared scales, ticks, tooltip, legend, annotation
layer, and panel frame. Pure selectors produce chart-ready, downsampled data (≤240 points) with units
and annotation markers. Canvas is allowed only if a heatmap/topology exceeds ~1,500 SVG nodes.

**Consequences.**
- Full control of tokens, density, accessibility, and interaction; no theme override wars.
- More code and more bugs to own; every chart needs a table fallback and tests.
- Performance is our responsibility: memoized selectors, per-panel subscriptions, no layout thrash.
- The design system and chart system must be documented and used consistently
  ([`design.md`](design.md) §5).

**Alternatives rejected.** Recharts/Visx/ECharts/Chart.js (theme fights, bundle, inconsistent
interaction); D3 (powerful but drawing is still custom and adds weight); canvas-first (accessibility
and crispness costs for most charts).

---

## ADR-005 — Custom Google OAuth + HMAC cookie session

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** Auth is Google-only. The app has no database in dev, and the brief explicitly says no
Auth.js dependency. Sessions must work across stateless instances and be revocable by secret
rotation.

**Decision.** Implement Google OAuth 2.0 Authorization Code flow with `state` + PKCE, server-side
token exchange, and a signed HttpOnly session cookie. Payload: `sub`, email, name, picture, role,
plan, orgId, `iat`, `exp`, `jti`; HMAC-SHA256 with `AUTH_SECRET`; 7-day expiry, `SameSite=Lax`,
`Secure` in production. Demo identity issues the same cookie shape with `demo: true`. No passwords,
no magic links, no other providers.

**Consequences.**
- No auth dependency, no DB, any instance can verify a session, simple local demo path.
- No server-side revocation list until Postgres sessions land; secret rotation is all-or-nothing.
- The cookie is a cache of plan/org, not authority: server-side entitlement must re-check.
- OAuth consent-screen branding/verification is an operational task, not code.

**Alternatives rejected.** Auth.js/NextAuth (dependency and DB adapter gravity); password auth
(security surface, brief excludes); JWT library (Node crypto is enough); session table now (requires
Postgres).

---

## ADR-006 — Demo-first Stripe, env-activated

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** The build must run without payment keys, but must not render a fake card form or imply a
charge that did not happen. Production needs real hosted Checkout and webhook-driven entitlement.

**Decision.** Stripe Checkout (hosted) activates only when `STRIPE_SECRET_KEY` and price IDs exist.
Success is verified server-side, then a signed entitlement cookie is issued. Without keys, upgrade is
a clearly labelled **demo activation** writing a `source: demo` entitlement. Webhooks are
signature-verified and idempotent by Stripe event ID. Prices are env-configurable.

**Consequences.**
- Local and preview builds exercise the whole upgrade UI without keys or card data.
- Demo entitlement is not a payment and must never be presented as one.
- Without a DB, idempotency is in-memory in local mode; production uses `stripe_events`.
- Team seat management is a documented follow-up; no fake team dashboard ships.

**Alternatives rejected.** Stripe Payment Links only (no server verification/entitlement control);
fake card form (deceptive, forbidden by the brief); requiring Stripe for dev (breaks zero-setup).

---

## ADR-007 — Telemetry boundary: logs/metrics/traces outside Postgres

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** The product displays logs, metrics, and traces, and a tempting shortcut is to store them
in Postgres. At 100-hour learners × five clusters, log lines alone would dwarf the account/progress
data and make the database bill indefensible. The brief explicitly forbids it.

**Decision.** Postgres stores **metadata only**: log sources, saved searches, alert rules, rule
events, trace links, daily SLO snapshots, audit. Log lines live in Loki/object storage, metrics in
Prometheus, spans in Tempo/Jaeger, backup objects in S3-compatible storage. In local mode, bounded
in-memory ring buffers stand in for those systems.

**Consequences.**
- Honest schema, survivable bill, clean separation of concerns.
- Local and production behaviour differ in retention/query capability; the app must not promise
  production retention it does not have.
- Linkages (log → pod → trace) are explicit metadata rows, not joins across a telemetry store.
- Any future "search all logs in SQL" request is an ADR, not a query.

**Alternatives rejected.** Logs/metrics/traces in Postgres (cost, cardinality, write amplification);
embedded SQLite/DuckDB (extra runtime, still wrong tool); Prometheus/Loki in dev (violates
zero-service setup).

---

## ADR-008 — 100-hour curriculum scope (12/72/20/3/2)

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** The founder expanded the original 8 modules / 40 lessons / 10 incidents to a 100-hour
path and made logs, rollbacks, backups, and container health first-class. The promise is operational
confidence, which cannot be delivered by a weekend course.

**Decision.** Launch with **12 modules × 6 lessons = 72 lessons/labs, 20 incidents, 3 capstones,
2 practical assessments, 4 spaced-review drills**, plus onboarding. Time math: 54 h lessons + 25 h
incidents + 12 h capstones + 4 h assessments + 4 h review + 1 h onboarding = **100 h**. Free tier:
Module 1 + incidents 1–2. Pro: everything else at $24/mo or $199/yr. Team $99/mo for 5 seats.

**Consequences.**
- Large content surface; quality is the main delivery risk. Build order and a no-filler rule are
  mandatory; gaps are flagged early rather than papered over.
- Pricing must reflect the depth; $24 is defensible against course libraries only if the experience
  is genuinely different.
- Counts are testable requirements: 12/72/20/3/2 appear in tests, features, and the changelog.
- If content slips, the claim slips with it. We do not ship a smaller path while advertising 100 h.

**Alternatives rejected.** 40-lesson launch (does not support the promise); 150+ hours (unshippable
at quality); quiz-style assessments (violates "operate, don't watch").

---

## ADR-009 — 10 tabs + settings information architecture

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** The product must cover visibility, incidents, clusters, workloads, releases, registry,
observability, recovery, terminal, and learning without becoming a maze. Operators think in jobs,
not in database tables.

**Decision.** Ten authenticated tabs under `/ops`: Command Center, Incidents, Clusters, Workloads,
Deploy, Registry, Observability, Recovery, Terminal, Academy — plus Settings and billing via
`/pricing`. Deep routes for cluster/workload/incident/lesson detail. The shell owns global cluster
context, range/live, command palette, notifications, and a truthful status bar.

**Consequences.**
- One stable mental model; every feature has a home; deep links are shareable.
- Observability and Workloads carry sub-views (metrics/logs/traces/SLOs/alerts;
  health/revisions/logs/metrics/YAML/config) rather than adding tabs.
- Recovery earns a whole tab; that is a product bet that recovery is the differentiator.
- New features must fit an existing tab or justify an IA change (new ADR).

**Alternatives rejected.** Fewer tabs with mega-pages (poor deep-linking, overloaded nav); more tabs
(nav sprawl); dashboard-only with modals (not shareable, not operator-like).

---

## ADR-010 — Design from scratch, no sibling-app inspiration

**Date:** 2026-12-02 · **Status:** Accepted

**Context.** The workspace contains sibling learning apps with shared stack conventions. The brief
and workspace instructions require each app to have its own personality and explicitly forbid copying
sibling design or taking inspiration without being asked.

**Decision.** Design STEVEDORE from first principles for infrastructure operators: "night shift at a
well-run port." Dark industrial default + warm blueprint light theme; Archivo, IBM Plex Mono, Source
Serif 4; sharp corners, hairlines, status LEDs, dense tables; custom SVG charts; own components and
copy. No sibling layout, component, copy, palette, or asset is reused. External tools inform
information architecture only (Grafana/k9s/Argo/Loki/Velero idioms), never visual skin or branding.

**Consequences.**
- Distinct product identity and a design surface we control end to end.
- More design/build work: tokens, components, charts, and docs from zero.
- Consistency must be enforced by the design system; drift is a real risk.
- Competitive research is allowed and cited, but no proprietary content, assets, or layouts are
  copied. "Inspired by the job" is not "copied from a competitor."

**Alternatives rejected.** Reuse a sibling app's shell/design system (forbidden, generic);
template a SaaS dashboard kit (generic, wrong density); clone Grafana's look (legibility yes,
identity no, and would blur the product).

---

## Changing a decision

1. Write a new ADR that names the superseded record and states the migration cost.
2. Update the affected docs (technical design, data schema, design, security, features).
3. Add a changelog entry under Unreleased.
4. If it changes scope or price, update the PRD and backlog, and say so explicitly to the founder.

Silent drift is the failure mode these records exist to prevent.
