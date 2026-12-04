# Changelog

All notable changes to STEVEDORE are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: semantic versioning.
All dates in this project are recorded as **2026-12-02**.

## [Unreleased]

### Added
- Nothing beyond 1.0.0. This section is for the next release.

### Changed
- Superseded by the 1.0.0 build entry below.

### Planned
- Team seat management, production Postgres persistence, live Google/Stripe/PostHog verification,
  real-sandbox executor tier, stronger capstone/assessment grading.

## [1.1.0] — 2026-12-02

### Added
- **Game Day / chaos experiments** (`/ops/game-day`): kill a pod, ship a bad image, or drain a node
  on purpose; blast-radius preview, state mutation, event/audit trail, history, Pro gate.
- **Postmortem workspace** (`/ops/incidents/[id]/postmortem`): structured summary/impact/detection/
  timeline/root-cause/lessons, owned action items with due dates/status, completeness score,
  Markdown copy/export, local save, postmortem index.
- **Spaced-review drill deck** (`/ops/academy/review`): 12 scenario drills across health, registry,
  scheduling, services, probes, OOM, rollback, canary, backup, etcd, HPA, and drain; due queue,
  two-day spacing after correct, XP, explanations, Academy card.
- Tests for Game Day and the 12 drills; full smoke and axe scans extended to the new pages.

### Changed
- App version 1.1.0. Settings About reflects it.

## [1.0.0] — 2026-12-02

### Added
- `production.md`: AlmaLinux 9 / rootless Podman / systemd / Caddy-nginx / Google / Stripe / Postgres runbook; `Containerfile` build args for public env; internal-only `overview.html`; design audit in `design_review.md`.
- Design/UX hardening: 0 axe-core WCAG 2.1 A/AA violations on core dark pages and all light pages; functional Academy filters; first-shift checklist; silenced alerts filtered; mobile sidebar backdrop/Escape; light-theme terminal/code overrides.
- Portfolio-required docs with exact filenames: `technical_architect.md`, `user_stories.md`, `tests.md`, `features_backlogs.md`, `marketing.md`, and a standalone `overview.html` technical/product brief.
- Next.js 16 / React 19 JavaScript application, port 3014, with a dark industrial + light blueprint
  design system, Archivo/IBM Plex Mono/Source Serif 4, responsive shell, and a 10-tab console.
- Deterministic simulation: 5 clusters, 26 nodes, 187 pods, 20 incidents, 6 SLOs, image registry,
  container health, revisions, logs, backups, restore points, DR drills, change freezes, and audit.
- Full terminal (xterm.js) with `kubectl`, `docker`, `helm`, `etcdctl`, `velero`, `vela`, `stern`,
  `crictl`, `journalctl`, and Linux basics; virtual FS; manifests; tab completion; history; streaming.
- Command Center NOC dashboard: live KPIs, area chart, SLO gauge, backup posture, pod-state donut,
  container-health restarts, event stream, cluster pulse, node heatmap, rollout strip.
- Incidents queue + workspace with sitrep, signals, logs, hints, runbook, embedded terminal, live
  state checks, resolution debrief, and postmortem draft.
- Clusters + node health drawer, cordon/drain/uncordon/replace, certificates, failover.
- Workloads explorer with Overview/Pods/Health/Revisions/Logs/Metrics/YAML/Config, scale, restart,
  rollback, delete pod.
- Deploy console: multi-region canary/rolling/blue-green, preflight, revision diff, pause, promote,
  abort, rollback.
- Registry with image layers, digests, scan findings, drawer, deploy link.
- Observability with PromQL-lite query bar, log explorer + histogram + saved searches + log alerts,
  trace waterfall, SLO burn, alert acknowledgement/silencing.
- Recovery with coverage matrix, policies, runs, restore points, verified restore wizard, DR drills.
- Academy with all 72 authored lessons, 20 incidents, 3 capstone checklists, 2 assessment checklists,
  progress/readiness/XP, server-side Pro gating.
- Auth: signed HttpOnly demo session + Google OAuth start/callback when configured; Stripe Checkout
  and webhook when configured; labelled demo activation otherwise; PostHog consent-aware wiring;
  no fake card form.
- Landing, pricing, legal placeholders, product tour, shift handoff, command palette, toasts,
  empty/loading/error states, settings, reset/export.
- Automated tests: seed invariants, simulation actions, chart selectors, terminal, all 20 incident
  fix paths, all 72 lesson solution paths. Browser smoke across all routes/content/mobile.

### Changed
- Documentation status moved from planning to shipped/wired/partial with explicit gaps.

### Changed
- Design/UX/a11y audit: stronger muted text contrast in both themes, dark-surface text overrides for code/terminal surfaces, proper form labels, valid `<dl>` semantics, focusable log regions, accessible heatmap roles, a real lock treatment for Academy rows, functional Academy filters, first-shift checklist, global time-range sync, and silenced-alert filtering.
- Demo hardening: demo identities are off when Google OAuth is configured; demo billing is off when Stripe is configured; same-origin checks and in-memory rate limits on auth/billing mutations; `?next=` open redirect fixed; CSP frame/base/object directives added.

### Fixed
- Standalone production start now prepares `.next/static` and `public`; `npm start` serves the standalone server on 3014.
- Session/Google state cookies only set `Secure` for HTTPS app URLs, so local production login works over HTTP.
- Mobile terminal hides the large ASCII banner and keeps the key bar visible at 390px.
- Log histogram reads the full recent log buffer; registry team labels no longer run into the repository name.

### Notes
- Live Google OAuth, Stripe, and PostHog require credentials and were not verified here; the code
  paths are present and fail closed to demo mode.
- Production Postgres/RLS, team seat management, real sandbox execution, and fully automated
  capstone/assessment grading remain backlog items. No fake feature is claimed shipped.

## [0.1.0] — 2026-12-02

Documentation and research release. Approved build brief plus the full doc set required before
application code. No app features are claimed as shipped.

### Added
- `prd.md` — problem, audience, JTBD, personas, goals/non-goals, 100-hour scope, 10-tab console,
  feature requirements, monetization, success metrics, risks, launch plan, open questions.
- `technical_design.md` — system architecture, simulation state machine, tick/reconciliation,
  revisions/rollback, logs, backup/restore, shell architecture, chart selectors, query parsers,
  auth/session, billing, analytics, local-first persistence, Postgres seam, telemetry boundary,
  Podman/AlmaLinux deployment, security, performance, trade-offs, ADR summary, testing.
- `design.md` — brand and voice, "night shift at a well-run port", full dark + light token sets,
  Archivo/IBM Plex Mono/Source Serif 4 typography, spacing/shape, components, 18+ chart types, panel
  chrome, live data contract, motion, responsive, accessibility, and page-by-page design for all
  10 tabs plus landing/login/pricing/settings.
- `testcases.md` — test strategy, severity, P0/P1 IDs, preconditions, steps, expectations, automation
  map; covers auth, paywall, billing, simulation, terminal, incidents, lessons, logs, rollbacks,
  backups, charts, analytics, mobile, a11y.
- `data_schema.md` — ERD diagrams, 74-table catalog, column/type/key/index/constraint summary, RLS
  and multi-tenancy notes, telemetry boundary, retention, migration path.
- `db/schema.sql` — executable PostgreSQL DDL (74 tables, enums, indexes, comments, RLS helper,
  updated_at triggers); validated against PostgreSQL 18.2, targets 16+.
- `curriculum.md` — complete 100-hour map: all 12 modules and 72 lesson titles, 20 incidents,
  3 capstones, 2 assessments, 4 spaced-review drills, exact time math, outcomes, free/pro split,
  prerequisites, quality bar.
- `userstories.md` — 5 personas, 10 epics, prioritized Given/When/Then stories.
- `instructions.md` — setup, env vars, demo accounts, scripts, Google OAuth, Stripe, PostHog, Podman
  deployment, reset, troubleshooting.
- `features.md` — feature inventory with status (`building`/`planned`/`shipped`), tab mapping,
  acceptance summary, and where to verify.
- `product_backlog.md` — Now/Next/Later with estimates, dependencies, acceptance criteria, risks,
  explicit out-of-scope.
- `research.md` — competitive research with citations (KodeKloud, Killercoda, Docker SimSpace,
  browser Kubernetes architecture, dashboard tools) and implications.
- `decisions.md` — ADR-001…010 with context, decision, consequences, alternatives.
- `security.md` — threat model, OAuth state/PKCE, Stripe webhooks/idempotency, XSS/terminal safety,
  no host execution, secrets, CSP, rate limits, PII/analytics, backup/restore data safety, checklist.
- `runbooks.md` — 14 in-app operational runbooks (crashloop through multi-region failover).
- `README.md` — overview, screenshot placeholders, quick start, scripts, demo mode, docs index,
  architecture summary, current status.
- `todolist.md` — timestamped build log for Phase 0 and Phase 1, with later phases as checklists.

### Changed
- Scope expanded on 2026-12-02 from the original 8 modules / 40 lessons / 10 incidents to
  **12 modules / 72 lessons / 20 incidents / 3 capstones / 2 assessments**, a **Recovery** tab, and
  a 100-hour path. Recorded in `decisions.md` ADR-008/009.
- Design scope expanded on 2026-12-02 to a dashboard-first console with 18+ state-driven visual
  types and explicit chart craft rules (`design.md` §5, ADR-004).
- Auth/billing confirmed demo-first: Google OAuth and Stripe activate through optional env keys; no
  fake card forms (ADR-005/006).
- Brand confirmed as **STEVEDORE**, "The container ops simulator" (ADR-010).

### Security
- Documented, not implemented: no host execution, server-gated paid content, signed HttpOnly
  sessions, webhook signature verification, CSP, rate limits, and RLS. No security control is
  claimed as shipped until the build and QA exist.

### Notes
- Documentation is the only deliverable in 0.1.0. `prompt.md` v1.2-rc1 is the source of truth.
- All product data (Vela Systems, teams, clusters, incidents, people) is fictional and synthetic.
- No competitor content, assets, layout, or copy was used. `research.md` cites public sources and
  describes tool idioms, not copies.

## Versioning policy

- `0.x` — pre-launch; docs and build change together.
- `1.0.0` — first public launch after Phase 9 QA, with `npm run build`/`npm test` green and the P0
  manual matrix passed.
- Patch releases fix defects without scope changes. Minor releases add features and must update
  `features.md`, `product_backlog.md`, and the relevant docs. Major releases require an ADR.

## Links

- [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
- [Semantic Versioning](https://semver.org/spec/v2.0.0.html)
