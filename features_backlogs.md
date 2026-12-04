# STEVEDORE — Features & Backlog

**Version:** 1.1.0 · 2026-12-02
**Purpose:** one page that tells you what is implemented now, what is deliberately partial, and what
comes next. The long inventories live in [`features.md`](features.md) and
[`product_backlog.md`](product_backlog.md); this is the bridge.

---

## 1. Implemented in v1.0.0 (local/demo build)

### New in v1.1.0
- **Game Day / chaos experiments** (`/ops/game-day`): pod kill, bad image, node drain; blast-radius preview, audit, event, Pro gate.
- **Postmortem workspace** (`/ops/incidents/[id]/postmortem`): structured draft, timeline, root cause, owned action items, completeness, Markdown export, local save.
- **Spaced-review drill deck** (`/ops/academy/review`): 12 scenario drills, due queue, two-day spacing after correct, XP, explanations.

### Product surface
- Public landing, pricing, login, legal, and billing-success pages.
- Demo identity + signed HttpOnly session; Google OAuth code path when configured.
- 10-tab console: Command Center, Incidents, Clusters, Workloads, Deploy, Registry, Observability,
  Recovery, Terminal, Academy + Settings.
- Global range (15m/1h/6h/24h/7d), live/pause, cluster context, status bar, command palette (⌘K),
  notifications, shift handoff, replayable tour, toasts, empty/loading/error states.

### Simulation
- 5 clusters, 26 nodes, 187 pods, 74 workloads, 12 namespaces, 18 images, 6 SLOs.
- Deterministic 3s tick with PRNG, pause on hidden tab, localStorage persistence, reset.
- Incident modifiers, pod health, probes, restarts, exit codes, OOM, eviction, node pressure.
- Revisions (3–8/workload), canary/rolling/blue-green rollout engine, rollback = new revision.
- Backup policies, runs, restore points, checksums, preflight, verification, RPO/RTO, DR drills.
- Audit log + event stream shared by UI and terminal.

### Terminal
- xterm.js with fit, theme, font size, mobile key bar, history, completion, Ctrl+C/L.
- Tokenizer: quotes, flags, pipes, `&&`, redirection, heredoc.
- `kubectl` (get/describe/logs/exec/apply/diff/delete/scale/set/rollout/patch/cordon/drain/top/
  config/auth/explain), `docker`, `helm`, `etcdctl`, `velero`, `vela`, `stern`, `crictl`,
  `journalctl`, `systemctl`, Linux basics.
- Virtual FS with lab manifests; no host execution.

### Learning
- 72 authored lesson bodies (12 modules × 6): read, objectives, artifact, lab, 1–2 checks, 3 hints,
  solution, debrief, 4-option quiz.
- 20 incident workspaces: sitrep, customer impact, pager, blast radius, metrics, logs, evidence,
  hints, runbook, embedded terminal, 47 state checks, commands, root cause/fix/verify/watch,
  postmortem, lesson.
- 3 capstones + 2 practical assessments as evidence checklists (partial).
- Progress, XP, readiness, local export; server-side Pro gating for paid content.

### Monetization/ops
- Free: Module 1 (6 lessons) + 2 incidents.
- Pro: $24/mo or $199/yr; Team: $99/mo for 5 seats.
- Stripe Checkout/confirm/webhook code path (wired), demo activation when no keys, no fake card form.
- PostHog consent-aware wiring (wired); no raw commands/logs; no-op without key.
- Containerfile (multi-stage, non-root, Node 20 Alpine), standalone `npm start`, health endpoint.

---

## 2. Partial (surface works, acceptance not fully met)

| Item | What exists | Gap |
|---|---|---|
| Capstones | Evidence checklist + XP | Not auto-graded against a scored rubric |
| Assessments | Time-boxed checklist | Not a proctored/auto-graded practical |
| Spaced review | Concept + terminal warm-up | No due-date scheduler/queue yet |
| Team plan | Plan card + Stripe price seam | No seat admin/team dashboard |
| Google/Stripe/PostHog | Full code paths | Not verified with live credentials here |
| Postgres | 74-table DDL + RLS + repository seams | Not connected; localStorage is dev truth |
| Production sandbox | Executor seam documented | No real isolated cluster worker |

---

## 3. Next (first 90 days)

1. **Postgres connection** — apply `db/schema.sql`, repository layer, account progress, team seats.
2. **Live integrations** — Google OAuth verification, Stripe test/live, PostHog project + consent
   audit, webhook idempotency tests.
3. **Capstone/assessment grading** — state + artifact rubric, timed sessions, anti-cheat boundaries.
4. **Spaced review scheduler** — due queue, weak-skill weighting, 10–15 min drills.
5. **Content editorial pass** — human review of all 72 lessons/20 incidents, screenshots, accessibility.
6. **Team product** — 5-seat org, shared billing, team progress, admin controls.

## 4. Later (3–12 months)

- Real-sandbox executor tier (gVisor/Firecracker) behind a queue, per-session limits, no host mount.
- More capstones/incidents (service mesh, operators/CRDs, Terraform/OpenTofu, GitOps).
- Mobile-native shell/gesture support.
- Certification-style practice exams with proctoring.
- SOC2-style audit, SSO/SAML/SCIM, data retention controls.
- More regions/teams and a "bring your own incident" authoring tool.

## 5. Explicitly out of scope

- Real Docker/Kubernetes execution in the default app.
- Real etcd/PVC backup against infrastructure.
- High-volume logs/metrics/traces in Postgres.
- Fake testimonials, fake logos, fake funding, fake "trusted by" proof.
- Email/password auth or non-Google social login at launch.

## 6. Definition of done for the next release

- Postgres-backed accounts and progress, with migration from local state.
- Live Google/Stripe/PostHog keys verified end-to-end in staging.
- Capstones/assessments auto-graded, not self-attested.
- `npm run build`, `npm test`, browser smoke green; no dead controls.
- Docs/feature statuses updated with evidence, not aspiration.
