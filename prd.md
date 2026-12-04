# STEVEDORE — Product Requirements Document

**Status:** Built and verified in local/demo mode, v1.0.0 (2026-12-02).
**Owner:** Founder / Product
**Source of truth:** [`prompt.md`](prompt.md) v1.2-rc1 (2026-12-02)
**One-liner:** A 100-hour, hands-on container and Kubernetes operations simulator where you run the platform, get paged, break things, roll them back, restore from backup, and fix them before the error budget burns down.

---

## 1. The problem

Container and Kubernetes training is stuck in three modes: watch a video, poke a disposable
playground for twenty minutes, or drill exam questions until you can pass a test you'll forget
in a month. None of them resemble the job.

The job is a pager at 02:14 UTC. A canary is failing in one region. A node just went NotReady.
The last backup is 26 hours old and nobody noticed. You form a hypothesis, run commands, and
either fix it or make it worse. That gap — between knowing the vocabulary and owning the
consequences — is what STEVEDORE sells.

Existing tools are complements, not competitors: Killercoda and Docker's SimSpace give you a
real cluster for a bounded exercise (see [`research.md`](research.md)); KodeKloud gives you
structured courses and labs; certification prep teaches exam shape. None of them run a
persistent, stateful platform where your bad rollback leaves a broken revision, your restore
can partially fail, and the dashboard reacts to the command you just typed.

## 2. Audience

Technical adults with Linux/developer fluency. They can `cd`, `ls`, `cat`, `grep`, read a stack
trace, and roughly explain an image and a container. They may not know Kubernetes vocabulary.
They do not need "what is a container?" cartoons; they need symptoms, a real command surface,
and honest feedback.

Four segments, in priority order:

1. **Junior/mid SRE, platform, DevOps, backend engineers** who can use a terminal but have never
   owned a production cluster.
2. **Developers** who can write a Dockerfile and freeze when a pod is CrashLoopBackOff.
3. **Career switchers** post-intro-course who need judgment rather than definitions.
4. **Certification candidates** (CKA/CKAD-flavoured skills) who want consequence-rich practice,
   not dumps.

Explicit non-audience: absolute beginners who have never opened a terminal, and staff engineers
who already run multi-region Kubernetes daily. We optimize for the first 0–2 years of platform
operations.

## 3. Jobs to be done

| # | When… | I want to… | So I can… |
|---|---|---|---|
| JTBD-1 | A pod is crashlooping and I don't know why | read previous logs, inspect state and exit code, and test one hypothesis at a time | fix it without guessing or redeploying blindly |
| JTBD-2 | A deploy is half-rolled-out and error rate is climbing | see revision history, diff it, pause and roll back with blast radius stated | stop the bleeding without breaking a second thing |
| JTBD-3 | A service returns 502s | check endpoints, selectors, DNS, and NetworkPolicy in one place | distinguish "app is down" from "traffic can't reach the app" |
| JTBD-4 | I'm asked "are we recoverable?" | see backup coverage, last verified restore, RPO/RTO | answer with evidence instead of vibes |
| JTBD-5 | I finished a course and still feel unqualified | work a 100-hour path of labs, incidents, capstones, and assessments on one persistent platform | say "I have operated containers in an enterprise environment" and mean it |
| JTBD-6 | I need to practice under pressure | get paged by a realistic incident with a timer, evidence, and checks | build the on-call reflex before it costs a real employer money |
| JTBD-7 | I'm learning Kubernetes vocabulary | see terms used in the terminal, manifests, and dashboards in context | retain the concept because I needed it to fix something |

## 4. Product promise and outcomes

After the 100-hour core path, the learner can:

- inspect images, layers, digests, tags, registries, and image metadata;
- build, run, exec, inspect, log, stop, and remove containers; explain namespaces/cgroups;
- debug exits, OOM, dependency unreachability, and failed health checks from evidence;
- read a manifest and know which field controls what; validate before applying;
- operate Deployments, ReplicaSets, StatefulSets, DaemonSets, Jobs, CronJobs;
- debug scheduling: requests/limits, taints, affinity, quotas;
- operate Services, Ingress, DNS, NetworkPolicies, and debug selector/DNS failures;
- configure liveness/readiness/startup probes and reason about exit codes and graceful shutdown;
- troubleshoot CrashLoopBackOff, ImagePullBackOff, Pending, OOMKilled, Evicted, NotReady;
- explain multi-tenancy, RBAC, quotas, policy boundaries;
- run rolling, canary, and blue-green releases across regions; pause, promote, abort, roll back;
- use revision history, diffs, and change-cause annotations; verify a rollback actually worked;
- read SLOs, error budgets, RED/USE metrics, events, alerts, and traces like an operator;
- query logs including `--previous`, build saved searches, correlate logs → pods → traces;
- diagnose container health from probes, restarts, last exit code, OOM events, health timelines;
- reason about node capacity, pressure, eviction, noisy neighbours; cordon/drain/uncordon safely;
- explain control-plane/data-plane split and what breaks when etcd/API server/scheduler degrade;
- define and prove RPO/RTO; create, verify, restore etcd/PVC/namespace backups; run DR drills;
- write a runbook and blameless postmortem another operator could use.

The promise is operational confidence, not certification. We do not sell a guaranteed pass.

## 5. Personas

**Maya Chen — SRE II (primary).** 28, three years of backend, first platform job. Runs `kubectl`
copy-paste from a runbook. Sharp, impatient with fluff, learns by breaking things. Wants to stop
being afraid of the pager. Success: resolves a SEV2 without asking a senior.

**Sam Rivera — Platform Engineer (primary).** 34, builds internal developer platforms. Knows
Kubernetes well enough to be dangerous, weak on recovery and multi-region failure modes. Wants
proof of operational judgment, not another certificate. Success: completes Disaster Day capstone
and can defend RPO/RTO numbers in a design review.

**Priya Nair — Career switcher (secondary).** 31, ex-support, completed a Docker course. Needs
vocabulary in context and a visible path. Price-sensitive, will use the free tier to decide.
Success: finishes Module 1 + two incidents and upgrades because the next incident is interesting.

**Dev Okonkwo — Backend developer (secondary).** 26, ships services, owns no infrastructure.
Wants to debug his own CrashLoops instead of filing a ticket. Success: fixes a probe and a
config error unaided, understands why the deploy stalled.

**Elena Vasquez — Engineering manager (buyer, not learner).** Evaluates Team plan for five
on-call engineers. Cares about consistent incident judgment and onboarding time, not XP. Success:
sees team-relevant outcomes documented, even if team dashboards are a follow-up.

## 6. Goals and non-goals

**Goals (launch)**

1. Deliver a stateful, deterministic simulated platform where every visible number derives from
   the same simulation state as the terminal.
2. Ship the 100-hour path: 12 modules / 72 lessons / 20 incidents / 3 capstones / 2 assessments.
3. Make logs, rollbacks, backups/restore, and container health first-class systems, not mocks.
4. Make the console feel like internal tooling (Grafana/k9s/Argo/Loki/Velero idioms) with a
   distinct STEVEDORE visual identity.
5. Free tier is genuinely useful: Module 1 + 2 incidents, full terminal, staging cluster.
6. Demo-first auth and billing: `npm run dev` works with zero keys; Google OAuth and Stripe activate
   via env vars.
7. Server-enforced entitlement so paid lesson/incident content is not sent to unentitled clients.
8. Pass `npm run build`, automated engine tests, and the P0 manual matrix at 1440/1024/768/390.

**Non-goals (explicitly out of scope, from brief §22)**

- Real Docker/Kubernetes execution on the host or a remote cluster.
- Real etcd/PVC backup against infrastructure. Recovery is a faithful simulation with real
  preflight/verification semantics.
- High-volume logs/metrics/traces in Postgres. Metadata only; telemetry lives in Loki/Prometheus/Tempo.
- Real multi-user collaboration, team dashboards, SSO/SAML/SCIM.
- Postgres as a dev dependency.
- Native mobile apps; AI chat tutor; proctored certification exams.
- Payment capture without configured Stripe keys.
- Email/password auth, magic links, non-Google providers.
- Kubernetes operators/CRDs deep-dives, service mesh deep-dives, Terraform.
- Fake logos, testimonials, funding, or customer metrics.

## 7. The 100-hour scope

| Block | Count | Avg time | Total |
|---|---:|---:|---:|
| Lessons/labs | 72 | 45 min | 54 h |
| Incidents | 20 | 75 min | 25 h |
| Capstones | 3 | 4 h | 12 h |
| Practical assessments | 2 | 2 h | 4 h |
| Spaced-review drills | 4 | 1 h | 4 h |
| Onboarding + setup | 1 | 1 h | 1 h |
| **Total** | | | **100 h** |

Path split: containers/orchestration ≈70%, infrastructure/recovery/operations ≈30%. The split is
visible in seed data, lessons, and incidents. Full map in [`curriculum.md`](curriculum.md).

## 8. The console: 10 tabs + settings

| # | Tab | Route | Job |
|---|---|---|---|
| 1 | Command Center | `/ops` | shift at a glance: SLOs, live metrics, incidents, health, backup posture |
| 2 | Incidents | `/ops/incidents`, `/ops/incidents/[id]` | queue + workspace with evidence, terminal, hints, checks |
| 3 | Clusters | `/ops/clusters`, `/ops/clusters/[id]` | regions, control plane, nodes, capacity, cordon/drain |
| 4 | Workloads | `/ops/workloads/...` | deployments, pods, health, revisions, logs, YAML, config |
| 5 | Deploy | `/ops/deploy` | rollout pipeline, canary, promote, abort, rollback, diff |
| 6 | Registry | `/ops/registry` | images, layers, digests, scans, vulnerability findings |
| 7 | Observability | `/ops/observability?view=...` | metrics, logs, traces, SLOs, alerts |
| 8 | Recovery | `/ops/recovery` | policies, backup runs, restore points, DR drills, RPO/RTO |
| 9 | Terminal | `/ops/terminal` | full command surface over the simulated cluster |
| 10 | Academy | `/ops/academy/...` | 100-hour path, labs, capstones, assessments, drills |
| — | Settings | `/ops/settings` | profile, plan, appearance, analytics, notifications, reset |

Global shell: logo, cluster context, global time range + live/pause, ⌘K palette, notifications,
user menu, sidebar with lock badges and Academy progress ring, on-call status, plan badge, status
bar (context, API latency, UTC clock, sim connection, backup age, build SHA). Mobile: top bar,
bottom nav (5 + More), compact range control.

## 9. Feature requirements

### 9.1 Command Center (P0)
KPI strip with sparklines and truthful deltas; cluster pulse; traffic/errors stacked chart;
pod-state donut; node capacity heatmap; error-budget burn; active incidents; live event stream with
pause; container-health strip; backup/recovery posture; log anomaly card; rollout strip; shift
checklist with real state. Asymmetric 12-column NOC layout. Every panel has chrome, units, range,
overflow, expand. Annotations for deploy/incident/restore/alert.

### 9.2 Incidents (P0)
Queue with severity/status/region/service filters and gating. Workspace: sitrep, signals
(metrics, current + previous logs, health timeline, probes, revisions, backup age, alerts),
embedded terminal sharing command history, 3-step hint ladder, runbook excerpt, 3–6 live checks,
resolution with root cause + postmortem draft + XP. Resolve disabled until checks pass, with reason.

### 9.3 Clusters (P0)
Region cards, topology strip, node/pod matrix, control-plane panel, node table, namespace quotas,
events, node drawer with conditions/kubelet/top pods/eviction history, cluster backup summary,
cordon/drain/uncordon with eviction preview and PDB check. Unsafe actions disabled with explanation.

### 9.4 Workloads (P0)
Dense sortable table with saved views. Detail tabs: Overview, Pods, Health, Revisions, Logs, Metrics,
YAML, Config. Health shows probe history, restarts, last exit code, OOM history, "what changed".
Revisions shows history, template hash, change cause, diff, rollback with confirm, annotate.
Logs shows current/previous, filters, tail, download. Scale (0–50), restart, rollback, delete pod.

### 9.5 Deploy / Orchestration (P0)
Service selector, per-region version/health, strategy (Rolling/Canary/Blue-Green), canary steps
0→25→50→100, start-rollout wizard with preflight (scan, backup age, PDB, capacity), preview of pod
count, progress over a short simulated window, promote/pause/abort/rollback, revision diff, recent
rollouts, change freeze with audited override. Known-bad image produces a paused failing canary.

### 9.6 Registry (P0)
Repos and tags with digest, size, layers, last pushed/pulled, scan status, owner. Drawer: layer
stack, base image, labels, package counts, CVEs with fixed-in, provenance. Deploy-this-image,
copy digest, pull. `docker pull/push/build` updates it.

### 9.7 Observability (P0)
Metrics view with PromQL-lite query bar (autocomplete, parse errors, instant/range, results table);
chart tools (crosshair, legend toggle, threshold, annotations, expand, table fallback). Logs:
histogram + brush, source/level/stream/time filters, structured search, live tail, previous logs,
expandable rows with trace/request IDs, saved searches, log-based alert rules, retention/cost
banner, redaction. Traces: list + waterfall + span detail, log→trace link. SLOs: objectives, budget,
burn. Alerts: firing/pending/resolved, acknowledge, silence 1h, link to incident.

### 9.8 Recovery (P0)
RPO/RTO posture verdict first. Coverage matrix (cluster × data class). Policies (schedule,
retention, encryption, immutability, scope, verify cadence) with run-now/pause. Runs with status,
size, checksum, verification, error reason. Restore points with inspect/verify/restore. Restore
wizard: point → target → preflight → typed confirm → progress → verification (counts, checksums,
readiness, smoke). Partial restores visibly partial. DR drills with timer/checklist/score. Audit
history. Pro-gated with a useful posture summary for free users.

### 9.9 Terminal (P0)
xterm.js full-screen, persistent session, context toolbar, mobile key bar. Commands for kubectl,
docker, helm, etcdctl, velero, stern, crictl, Linux basics; virtual FS, manifests, tab completion,
persistent history + Ctrl+R, `--watch`, log streaming, sanitized output, no host execution.
Documented command set works; unknown commands fail honestly with suggestions.

### 9.10 Academy (P0)
Path, module pages, lesson pages (10–20 min read + 25–45 min lab, some 60–90 min deep labs),
hints, checks with specific failures, debriefs; capstones (5–8 checks, written debrief);
assessments (2 h, clean cluster, rubric); spaced review (4 drills, transparent due dates);
progress, skills, readiness, streaks, export; content search/filter; server-enforced gating;
locked pages show outline + CTA.

### 9.11 Settings (P1)
Profile; plan/billing portal or honest demo manager; appearance (dark/light/system, reduced motion,
density) applied globally; analytics consent; notification thresholds that affect the notification
centre; simulation pause/reset (two-step, includes backups), export progress; shortcuts; sign out;
about with version/build SHA/simulation disclaimer.

### 9.12 Public + shell (P0)
Landing with real dashboard/terminal preview, curriculum, pricing, FAQ, simulation disclosure.
Pricing with plan comparison and FAQ. Login with Google (when configured) and two demo identities.
Legal placeholders that are honest about being a simulation. Product tour (8–10 steps), shift
handoff onboarding, command palette, toasts, form validation, empty/loading/error states everywhere.

## 10. Non-functional requirements

- **Determinism:** same seed + same actions = same charts and checks. Noise lives in the sim.
- **Live contract:** sim ticks every 3s while visible; charts update on tick; pause freezes all
  panels; range changes re-query the same state; downsampling ≤240 points.
- **Performance:** warm local first load <3s; interactions <100ms; initial route JS ~250KB gzip;
  xterm/heavy pages lazy; tables virtualized; no layout thrash on tick.
- **Accessibility:** WCAG AA, keyboard-only flows, 44px targets, data-table fallback for charts,
  reduced-motion honored, status never colour-only.
- **Responsive:** 1440/1024/768/390; terminal usable on mobile.
- **Security:** no host execution; signed HttpOnly session; CSP; no secrets in client; sanitized
  terminal/log output; rate limits on auth/checkout/validation.
- **Honesty:** "simulated cluster" labelled where it matters; no fake metrics presented as real.
- **Local-first:** no database or keys required for `npm run dev`; Postgres schema is a documented seam.

## 11. Monetization

| Plan | Price | Includes |
|---|---|---|
| Apprentice (Free) | $0 | Module 1 (6 lessons), 2 incidents, staging cluster, full terminal, read-only prod views, read-only log viewer, community hints |
| Operator (Pro) | $24/mo or $199/yr (~31% saving) | Modules 2–12, all 20 incidents, all clusters, deploy/rollback, full Observability, Recovery, capstones, assessments, spaced review, progress export, priority hints |
| Platform Team | $99/mo, 5 seats | shared billing, team progress (documented follow-up), dedicated onboarding call |

Rules: no card for free; clear cancel-anytime; useful paywall showing exactly what unlocks; no fake
countdowns; Stripe Checkout only when keys exist, otherwise labelled demo activation writing a signed
entitlement cookie; never render a fake card form; server-verified checkout session; env-configurable
prices; team seat management may be a documented follow-up but no fake team dashboard.

## 12. Success metrics

North star: **verified lab completions per weekly active learner** (a completion requires all checks
passing, not a page view).

| Metric | Target at 90 days | Instrumentation |
|---|---|---|
| Landing → sign-in | ≥12% | PostHog `landing_viewed` → `sign_in_completed` |
| Sign-in → first incident resolved | ≥35% in 7 days | `incident_resolved` |
| Free → Pro conversion | 3–6% of activated free users | `paywall_viewed` → `checkout_completed` |
| Module 1 completion | ≥45% of activated users | `lesson_completed` |
| Median session length | 22–40 min | PostHog session events |
| Incident retry rate | <25% resolved without a retry | `incident_opened` / `incident_resolved` |
| Paywall bounce | <60% leave without scroll/interaction | `paywall_viewed` + UI events |
| Terminal error rate | <8% unknown-command rate after Module 1 | `terminal_command_run` family only |
| Checkout success (test mode) | ≥95% | server logs + `checkout_completed` |
| Doc/QA gate | 0 P0 bugs at launch | manual matrix |

Guardrail metrics: crash-free sessions ≥99.5%, p95 route TTFB <800ms local, support requests about
"broken button" = 0 (no dead controls), refund rate <2%.

## 13. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| 72 authored lessons is a large content surface; quality drops late | High | High | Build order in brief §20; flag gaps early; no filler; ship honest status |
| Simulation and UI drift (chart says one thing, terminal another) | Medium | High | One reducer, pure selectors, selector unit tests, state invariants |
| Charts become decorative or hard-coded under time pressure | Medium | High | Chart selectors required for every visual; no component-local data |
| Paywall leaks paid content client-side | Medium | High | Server-side entitlement check before render; paid content not in free bundle |
| Terminal scope creep (every kubectl flag) | High | Medium | Documented command set is the contract; unknown flags error honestly |
| Mobile terminal unusable | Medium | Medium | Key bar, fit addon, font scaling, 390px test gate |
| localStorage payload bloat / corrupt state | Medium | Medium | Bounded ring buffers, schema version, migration + reset path |
| Demo-first auth mistaken for production security | Low | High | Production checklist in `security.md`; demo mode labelled |
| Stripe/Google setup gaps at launch | Medium | Medium | Optional by design; demo paths tested; setup docs |
| Legal pages read as real legal advice | Low | Medium | Plain-language placeholder disclaimer, no fake entity |
| Scope expansion after approval | Medium | High | Change recorded in `decisions.md` + `changelog.md`; backlog, not silent scope |

## 14. Launch plan

**Phase 0 — Research & brief (2026-12-02).** Complete: brief v1.2-rc1, decisions locked, competitive
research in `research.md`.

**Phase 1 — Docs (2026-12-02).** This documentation set, including schema DDL and test plan. Complete.

**Phase 2 — Foundation.** Next.js 16 App Router (JS), fonts, tokens, base UI, shell, auth/demo
session, route guards.

**Phase 3 — Simulation.** PRNG, seed world, reducer, actions, metrics, health/probes, revisions, log
ring buffers, backup/restore points, persistence, tests.

**Phase 4 — Terminal.** xterm, parser, command families, virtual FS, completion, streams, tests.

**Phase 4.5 — Visualization foundation.** Chart primitives, scales/axes/tooltip/legend/annotations,
panel chrome, selectors + downsampling tests, then Command Center NOC layout.

**Phase 5 — Console pages.** Command Center, Clusters, Workloads, Registry, Deploy, Observability,
Recovery.

**Phase 6 — Content engine.** Modules/lessons/incidents/capstones/assessments, checks, gating,
debriefs, progress, spaced review.

**Phase 7 — Monetization & polish.** Stripe/demo billing, paywall, analytics, tour, settings,
landing/pricing/legal.

**Phase 8 — QA.** Responsive, a11y, empty/error, performance, cross-browser, full test pass.

**Phase 9 — Ship.** `npm run build`, `npm run start`, route smoke, screenshot walkthrough, final report.

Launch gate (all required): `npm install && npm run dev` on port 3014 with no services; build and
tests pass; all routes render at four widths; no dead controls; docs accurate; features.md status
honest; changelog has the launch entry.

## 15. Open questions

1. **Stripe live prices:** do we launch with $24/$199/$99 exactly, or hold price IDs env-configurable
   until first customer conversation? Current assumption: env-configurable, defaults documented.
2. **Team seats:** is seat management a launch requirement or a documented follow-up? Current
   assumption: follow-up; plan card and price wiring only, no fake team dashboard.
3. **Data retention:** target 7-day log retention in the sim copy. Does Pro get longer retention
   later, or is 7 days a fixed teaching constraint?
4. **Assessment integrity:** practical assessments run on a clean simulated cluster. Do we need
   attempt limits or cooldowns to keep the readiness score meaningful?
5. **Content review:** who signs off on the 72 lessons for technical accuracy before launch? A
   second SRE reviewer is assumed but not staffed.
6. **Google OAuth verification:** production consent screen branding requires domain + privacy
   policy. Is that before or after first paying users?
7. **Analytics granularity:** `terminal_command_run` records command family only. Do we need
   per-family error rates to prioritize content fixes, and is that acceptable to users?
8. **Postgres timing:** schema ships now, runtime swap later. What trigger moves us to real accounts
   and cross-device progress — first team customer, or first 100 paying users?
9. **Light theme default:** dark is default; is light "blueprint" offered on the landing page or only
   after sign-in? Current assumption: after sign-in and in settings.
10. **Support channel:** docs mention a support contact. Which one, and does it appear in-app before
    launch?

## 16. Decision references

Product decisions locked 2026-12-02 (brief §23): brand STEVEDORE; simulated cluster, no host
execution; demo-first auth/billing; 12/72/20/3/2 content; dark industrial + light blueprint design;
free Module 1 + 2 incidents, Pro $24/$199, Team $99. Architecture decisions are recorded in
[`decisions.md`](decisions.md) (ADR-001…010). Scope changes must be recorded there and in
[`changelog.md`](changelog.md).
