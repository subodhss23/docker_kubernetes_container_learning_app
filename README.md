# STEVEDORE

**The container ops simulator. 100 hours. Real consequences.**

STEVEDORE drops you into the on-call rotation of a fictional platform team and hands you the
terminal. A pod is crashlooping in staging. A canary is failing in one region. The last etcd snapshot
is 26 hours old and nobody noticed. You read the signal, form a hypothesis, change state, and watch
the dashboards react. Then you debrief and get the next incident.

It is a **simulated** enterprise platform — no real Docker daemon or Kubernetes cluster is touched —
but the commands, state transitions, revisions, logs, backups, and restores are modelled faithfully
enough that the muscle memory is real.

- **100-hour path:** 12 modules · 72 lessons/labs · 20 incidents · 3 capstones · 2 practical assessments.
- **Operations depth:** Game Day chaos experiments, postmortem/action-item workspace, and a 12-card spaced-review drill deck.
- **10-tab console** built like internal tooling: Command Center, Incidents, Clusters, Workloads,
  Deploy, Registry, Observability, Recovery, Terminal, Academy.
- **One state machine** behind the terminal, charts, checks, and audit. If a command changes a pod,
  the dashboard says so on the next tick.
- **Free tier that is actually useful:** Module 1 (6 lessons), 2 incidents, staging cluster, full
  terminal. Pro is $24/mo or $199/yr. Team is $99/mo for 5 seats.

> The pager is fake. The muscle memory isn't.

## Screenshots

Real captures from the running app. No mockups, no fake UI images.

![Command Center](docs/screenshots/command-center.png)

![Incident workspace + embedded terminal](docs/screenshots/incident-terminal.png)

| View | Path |
|---|---|
| Game Day / chaos experiments | [`docs/screenshots/game-day.png`](docs/screenshots/game-day.png) |
| Postmortem editor | [`docs/screenshots/postmortem.png`](docs/screenshots/postmortem.png) |
| Spaced-review drill deck | [`docs/screenshots/review-deck.png`](docs/screenshots/review-deck.png) |
| Landing | [`docs/screenshots/landing.png`](docs/screenshots/landing.png) |
| Pricing | [`docs/screenshots/pricing.png`](docs/screenshots/pricing.png) |
| Command Center (NOC wall) | [`docs/screenshots/command-center.png`](docs/screenshots/command-center.png) |
| Incident workspace + terminal | [`docs/screenshots/incident-terminal.png`](docs/screenshots/incident-terminal.png) |
| Log explorer + histogram | [`docs/screenshots/observability-logs.png`](docs/screenshots/observability-logs.png) |
| Deploy / canary + revision diff | [`docs/screenshots/deploy-canary.png`](docs/screenshots/deploy-canary.png) |
| Recovery coverage + restore verification | [`docs/screenshots/recovery.png`](docs/screenshots/recovery.png) |
| Academy path | [`docs/screenshots/academy.png`](docs/screenshots/academy.png) |
| Registry + scan findings | [`docs/screenshots/registry.png`](docs/screenshots/registry.png) |
| Terminal | [`docs/screenshots/terminal.png`](docs/screenshots/terminal.png) |
| Workload health | [`docs/screenshots/workload-health.png`](docs/screenshots/workload-health.png) |
| Mobile Command Center (390px) | [`docs/screenshots/mobile-command-center.png`](docs/screenshots/mobile-command-center.png) |
| Light blueprint theme | [`docs/screenshots/command-center-light.png`](docs/screenshots/command-center-light.png) |

## Quick start

```bash
cd docker_kubenetes_container_managemnet_empty
npm install
npm run dev
```

Open <http://localhost:3014>. No Postgres, no API keys, no external services. On `/login`, choose a
demo identity:

- **Maya Chen** — SRE II (the default path)
- **Sam Rivera** — Platform Engineer

Then take the shift handoff, skip or take the tour, and fix the first crashloop.

## Scripts

| Script | Does |
|---|---|
| `npm run dev` | Next.js dev server on port **3014** |
| `npm run build` | production build (required gate) |
| `npm start` | serve the production build on 3014 |
| `npm test` | `node --test` for sim, shell, selectors, parsers, graders, backups |
| `npm run smoke` | route/auth/health smoke checks against a running server |

Environment is optional. See [`.env.example`](.env.example) and
[`instructions.md`](instructions.md) for Google OAuth, Stripe, PostHog, and Podman deployment.

## Demo mode

Without keys, the app is fully usable and clearly labelled:

| Integration | With keys | Without keys |
|---|---|---|
| Auth | Google OAuth 2.0 + PKCE, signed HttpOnly session | two demo identities, same session shape, `demo: true` |
| Billing | Stripe hosted Checkout + verified webhook | **demo activation**, labelled; no card form |
| Analytics | PostHog, consent-aware, no raw command text | silent no-op, zero requests |
| Database | Postgres schema ready (`db/schema.sql`) | localStorage only (`stevedore:v1:*`) |

## Verification

- `npm run build` — passes on Next.js 16.4.6 (Turbopack).
- `npm test` — 12/12 tests: seed invariants, actions, chart selectors, terminal, Game Day, drills,
  all 20 incident fix paths, all 72 lesson solution paths.
- Browser smoke — every console route, all 72 lessons, all 20 incidents, capstones/assessments,
  demo login, Pro upgrade, mobile 390px, light theme. No console errors, no failed requests.
- Accessibility — axe-core WCAG 2.1 A/AA: 0 violations on 13 core dark pages, 0 contrast violations
  on 21 light pages, 0 on landing/pricing/login/mobile. See [`design_review.md`](design_review.md).
- Live Google OAuth, Stripe, and PostHog credentials were not available; those paths are `wired` and
  fail closed to demo mode. See [`features.md`](features.md) for the honest status.

## Docs index

| Doc | What it answers |
|---|---|
| [`prd.md`](prd.md) | problem, users, JTBD, scope, requirements, pricing, metrics, risks, launch |
| [`technical_architect.md`](technical_architect.md) | architecture companion: system shape, data flow, deployment, trade-offs, implementation snapshot |
| [`technical_design.md`](technical_design.md) | deeper implementation design: state machine, shell, charts, auth, billing, persistence, ADRs |
| [`design.md`](design.md) | brand, voice, tokens, typography, components, 18+ charts, page-by-page design, a11y |
| [`tests.md`](tests.md) | test strategy, P0/P1 cases, execution record |
| [`testcases.md`](testcases.md) | detailed test-case inventory |
| [`data_schema.md`](data_schema.md) | ERD, table catalog, RLS, retention, migration path, telemetry boundary |
| [`db/schema.sql`](db/schema.sql) | executable PostgreSQL DDL (74 tables, validated) |
| [`user_stories.md`](user_stories.md) | personas, user journeys, epics, Given/When/Then stories |
| [`userstories.md`](userstories.md) | detailed story inventory |
| [`curriculum.md`](curriculum.md) | all 72 lesson titles, 20 incidents, capstones, assessments, 100h math |
| [`runbooks.md`](runbooks.md) | the in-app operational runbooks (crashloop → etcd → failover) |
| [`instructions.md`](instructions.md) | local setup, env, OAuth/Stripe/PostHog, troubleshooting, reset |
| [`production.md`](production.md) | copy-paste AlmaLinux / Podman / TLS / Google / Stripe / Postgres runbook |
| [`features_backlogs.md`](features_backlogs.md) | implemented / partial / next / later, one-page bridge |
| [`features.md`](features.md) | feature inventory with honest status and where to verify |
| [`product_backlog.md`](product_backlog.md) | Now/Next/Later, acceptance criteria, estimates, out-of-scope |
| [`research.md`](research.md) | competitive research with sources and implications |
| [`decisions.md`](decisions.md) | ADR-001…010 |
| [`security.md`](security.md) | threat model, OAuth/Stripe safety, XSS, secrets, checklist |
| [`marketing.md`](marketing.md) | target users, positioning, channels, launch, pricing, metrics |
| [`design_review.md`](design_review.md) | design/UX/a11y audit, findings, fixes, remaining risks |
| [`overview.html`](overview.html) | **internal only** technical/product overview with screenshots, architecture, schema, money |
| [`changelog.md`](changelog.md) | Keep a Changelog history |
| [`todolist.md`](todolist.md) | timestamped build log and phase checklists |
| [`prompt.md`](prompt.md) | approved build brief (source of truth) |

## Architecture at a glance

```mermaid
flowchart LR
  subgraph Browser
    UI[React 19 console]
    CTX[SimulationProvider<br/>useReducer]
    SEL[Pure selectors]
    SH[xterm.js shell]
    LS[(localStorage)]
    UI --> SEL --> CTX
    UI --> SH --> CTX
    CTX <--> LS
  end
  subgraph Next.js 16 server
    AUTH[/api/auth/*]
    BILL[/api/billing/*]
    ENT[/entitlement gate/]
    HEALTH[/api/health/]
  end
  UI -->|signed HttpOnly cookie| AUTH
  UI --> BILL
  AUTH -. optional .-> G[Google]
  BILL -. optional .-> S[Stripe]
```

- **Next.js 16 App Router + React 19, JavaScript only.** CSS Modules, custom SVG charts, no chart
  or UI library.
- **Deterministic simulation:** seeded PRNG, 3s tick while visible, one reducer, pure actions,
  bounded ring buffers, schema-versioned localStorage.
- **Terminal:** xterm.js over a pure tokenizer → parser → command registry → renderer. No host
  execution. The documented command set is the contract.
- **Production seams:** Google OAuth, Stripe Checkout/webhook, PostHog, Postgres (metadata only).
  Logs/metrics/traces stay in Loki/Prometheus/Tempo, never Postgres.
- **Deploy:** Podman on AlmaLinux, `next build` + `next start`, health route, non-root container.

Seed world (the simulation you operate):

| Cluster | Region | Nodes | Pods | Purpose |
|---|---|---:|---:|---|
| `prod-use1` | us-east-1 | 8 | 96 | primary production |
| `prod-euw1` | eu-west-1 | 6 | 68 | EU production |
| `prod-apse1` | ap-southeast-1 | 5 | 52 | APAC production |
| `staging-usw2` | us-west-2 | 4 | 38 | staging |
| `edge-gru` | sa-east-1 | 3 | 18 | edge/canary |

Namespaces: `payments`, `checkout`, `search`, `identity`, `growth`, `data`, `observability`,
`platform-system`, `kube-system`. Teams: Payments, Checkout, Search, Identity, Growth, Data,
Platform. All synthetic.

## Current status

**Documentation set v0.1.0 — complete (2026-12-02).**
**Application — build in progress.** Core features are marked `building` in [`features.md`](features.md);
nothing is claimed as shipped until QA passes and `npm run build` + `npm test` are green. See
[`todolist.md`](todolist.md) for the phase log and [`changelog.md`](changelog.md) for what has
actually changed.

Known scope boundaries at launch: no real cluster execution, no real backup infrastructure, no team
dashboards/SSO, no Postgres requirement in dev. Full list in [`prd.md`](prd.md) §6 and
[`product_backlog.md`](product_backlog.md).

## License and honesty

Private project. All companies, people, clusters, images, and incidents are fictional synthetic data.
STEVEDORE is a simulation: it does not connect to your infrastructure and never executes commands on
the host.
