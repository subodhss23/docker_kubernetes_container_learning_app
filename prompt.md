# STEVEDORE — Build Brief & Agent Instructions

**Status:** Approved and built on 2026-12-02. v1.0.0 local/demo build is implemented; see `changelog.md`, `features.md`, and `todolist.md` for verified status and known limitations.
**Version:** 1.2-rc1
**Date:** 2026-12-02
**Working title:** STEVEDORE (a stevedore is the person who loads and unloads container ships; the name is deliberately a little insider, a little salty, and impossible to confuse with another generic "KubeLearn" dashboard).
**One-liner:** A 100-hour, hands-on container and Kubernetes operations simulator where you run the platform, get paged, break things, roll them back, restore from backup, and fix them before the error budget burns down.

---

## 0. Review gate

This file is the contract for the build. It is intentionally opinionated. If any decision below is wrong, say so now. Once approved:

1. I write the product docs (`prd.md`, `technical_design.md`, `design.md`, `testcases.md`, `data_schema.md`, `userstories.md`, `instructions.md`, `features.md`, `product_backlog.md`, `curriculum.md`, `runbooks.md`, `changelog.md`, `todolist.md`, `README.md`).
2. I scaffold the app and build in the sequence in §20.
3. I keep `todolist.md` and `changelog.md` updated as work happens, not at the end.
4. Nothing ships with a dead button, a lorem ipsum paragraph, or a fake "coming soon" tab.

The target directory is empty today: `docker_kubenetes_container_managemnet_empty/`.

---

## 1. The problem

Most container and Kubernetes training is one of three things:

- a video course you watch while half-paying attention;
- a disposable playground where you run six commands and learn nothing about consequences;
- a certification quiz mill that teaches you to pass, not to operate.

None of them feel like the job. The job is: it's 02:14 UTC, a deploy is half-rolled out across three regions, one cluster is shedding requests, a node is NotReady, and you have to form a hypothesis, run commands, and fix it without making it worse.

STEVEDORE is a simulated enterprise platform team. The learner is dropped into a realistic on-call rotation at a fictional company and operates a live system: clusters, nodes, namespaces, deployments, pods, images, registries, services, rollouts, SLOs, alerts, and incidents. The terminal is real in the sense that commands mutate a deterministic cluster state machine and the dashboards react. It is not a real shell on the host — that is a deliberate security and deployment decision (see §10.1).

The promise: **spend 100 focused hours and you can confidently say you have operated containers in an enterprise environment.** Not "I watched a Kubernetes course." Operated: deployed, debugged, rolled back, restored, and explained what happened.

---

## 2. Audience

Technical adults who already have some Linux and developer fluency:

- junior/mid DevOps, SRE, platform, and backend engineers who can use a terminal but have never owned a production cluster;
- developers who can write a Dockerfile but freeze when a pod is CrashLoopBackOff;
- career switchers who have completed a basic Docker/K8s course and need judgment, not more definitions;
- certification candidates (CKA/CKAD-flavoured skills) who want consequence-rich practice rather than exam dumps.

They do **not** need a "what is a container?" cartoon. They need realistic symptoms, a real command surface, and someone telling them the truth when they make it worse.

Assume the learner:
- can `cd`, `ls`, `cat`, `grep`, and read a stack trace;
- knows what an image and a container are, roughly;
- may not know Kubernetes vocabulary yet.

The app must teach the vocabulary in context, not in a glossary ghetto.

---

## 3. The promise and learning outcomes

After completing the **100-hour core path** (72 lessons/labs, 20 incidents, 3 capstones, 2 practical assessments, and spaced review), a learner should be able to:

**Containers & orchestration (≈70% of the experience)**
1. Explain and inspect images, layers, digests, tags, registries, and image metadata.
2. Write and reason about a Dockerfile; build, run, exec into, inspect, log, stop, and remove containers.
3. Explain container isolation (namespaces, cgroups, capabilities) and why it is not a VM.
4. Debug a container that exits immediately, exhausts memory, cannot reach a dependency, or fails its health check.
5. Wire container networking, ports, bridge/overlay networks, volumes, bind mounts, config, and secrets.
6. Read a Kubernetes manifest and know which field controls what; validate it before applying.
7. Operate Deployments, ReplicaSets, StatefulSets, DaemonSets, Jobs, and CronJobs.
8. Debug scheduling failures: resources, requests/limits, taints/tolerations, affinity, quotas.
9. Operate Services, Ingress, DNS, and NetworkPolicies; debug a selector mismatch and a DNS failure.
10. Configure liveness, readiness, and startup probes; reason about restart policies, exit codes, and graceful shutdown.
11. Troubleshoot CrashLoopBackOff, ImagePullBackOff, Pending, OOMKilled, Evicted, NotReady, and probe failures from evidence.
12. Explain multi-tenant namespaces, RBAC, quotas, and policy boundaries.
13. Perform a multi-region rolling, canary, and blue-green release; pause, promote, abort, and roll back safely.
14. Use revision history, deployment diffs, and change-cause annotations to understand and reverse a bad release.
15. Read SLOs, error budgets, RED/USE metrics, events, alerts, and traces like an operator.
16. Query logs (including previous-container logs), build saved searches, correlate logs to pods/traces, and reason about retention and cost.
17. Diagnose container health from probe status, restart history, last exit code, OOM events, and health-check timelines.

**Infrastructure, recovery & operations (≈30%)**
18. Reason about nodes, capacity, CPU/memory pressure, disk pressure, eviction, and noisy neighbours.
19. Cordon, drain, and uncordon a node without taking down a service.
20. Explain the control plane/data plane split and what breaks when the API server, etcd, scheduler, or kubelet degrades.
21. Reason about regions, latency, failover, capacity headroom, and blast radius.
22. Design a backup strategy for etcd, PVCs, registry metadata, configuration, and secrets; define RPO/RTO.
23. Create, verify, and restore backups; run a disaster-recovery drill and prove data integrity after restore.
24. Recover a control plane from an etcd snapshot and a namespace from a volume snapshot without pretending it is easy.
25. Write a runbook and a blameless postmortem that another operator could actually use.

The app should make progress visible: skills matrix, readiness score, hours invested, completed labs, resolved incidents, backup/restore drills completed, and a shift report.

---

## 3.1 Non-negotiable operational concepts

These four concepts are not "also included." They are first-class systems with UI, terminal commands, simulation state, content, incidents, and checks. If any of them is a static mock, the product fails its promise.

| Concept | What the learner must do | Where it lives | Terminal surface | Evidence/check |
|---|---|---|---|---|
| **Logs** | Read current and previous container logs, filter by level/source, search structured fields, tail live, correlate a log line to a pod and trace, build a saved search and a log-based alert, explain retention/cost, debug a log pipeline that is dropping lines | Observability → Logs; workload Logs tab; incident signals; Command Center log anomaly card | `kubectl logs` (`--previous`, `-f`, `--since`, `-l`, `-c`), `stern`, `docker logs`, `journalctl`, `crictl logs` | Find the failing line; identify the exception fingerprint; prove a log-based alert fires; detect a log gap |
| **Rollbacks** | Read revision history, diff revisions, pick a known-good revision, understand blast radius, pause/abort a rollout, roll back, verify the rollback with pods/health/logs/metrics, and know when a rollback is unsafe (e.g., a schema migration) | Deploy → Revisions/Rollout; workload Revisions tab; incident #6/#10/#12 | `kubectl rollout history/undo/pause/resume`, `kubectl diff`, `helm rollback`, `docker` image/tag history | State check: correct revision restored, pods healthy, error rate recovered, rollback event/audit exists |
| **Backups & restore** | Define a backup policy (scope, schedule, retention, encryption, immutability), run a backup, verify checksum, restore a namespace/PVC/etcd snapshot, pass preflight, prove data integrity, measure RPO/RTO, and diagnose a missed backup window | Recovery tab; cluster backup summary; Command Center backup posture; incidents #13/#14/#15 | `etcdctl snapshot save/status/restore`, `velero backup/restore`, `kubectl get volumesnapshot`, `vela backup/verify/restore/dr` | Restore completes, checksums match, app smoke check passes, RPO/RTO within target, audit entry exists |
| **Container health** | Read probe config and results, diagnose restart loops, find the last exit code and OOM history, distinguish liveness vs readiness failures, fix a probe, verify graceful shutdown, and roll health up to node/service level | Workload Health tab; pod detail; incident signals; Command Center health strip; cluster node drawer | `kubectl describe` (last state, exit code, probes), `kubectl get events`, `kubectl exec -- curl /healthz`, `docker inspect --format`, `crictl inspect`, `journalctl -u kubelet` | Health checklist passes: probe OK, restarts stable, no OOM in window, traffic served, root cause debrief |

**Cross-cutting rules**
- A log line must never be invented on the fly without being tied to a source, timestamp, and pod; `--previous` must show the crashed container's last lines, not the current one's.
- A rollback must create a **new revision** that points at the old template; it must not rewrite history. The UI must show why a rollback can be unsafe.
- A restore must never be instant or silent. It runs preflight, shows progress, verifies checksums/object counts, and can partially fail. "Success" is a check, not a toast.
- Container health must be derived from probe results and container state, not a status string that someone typed. A pod cannot be "Running" and "not ready" without the UI explaining why.
- These concepts must appear in at least 4 modules, 8 incidents, and all 3 capstones. They are part of the 70/30 split, not a side quest.

---

## 3.2 Graphical fidelity & live dashboard contract

This is a **dashboard product**, not a form product with a few charts bolted on. The console must look and behave like the internal tools an infrastructure team actually stares at all day — Grafana, Prometheus, k9s, Lens, Argo CD, Datadog/Loki, Jaeger, Velero, PagerDuty — while keeping STEVEDORE's own visual identity. We borrow the **information architecture and interaction patterns**, never the visual skin.

**The core rule:** every visual is driven by the same simulation state as the terminal. If a command changes a pod, a chart, badge, table, topology edge, or health timeline must reflect it on the next tick. No decorative charts. No hard-coded numbers. No "demo data" that never moves.

### 3.2.1 Real-tool idioms to emulate

| Tool idiom | What the learner should feel | Where it appears |
|---|---|---|
| **Grafana** | Time range, refresh/live, panel chrome, legends, annotations, crosshair, full-screen panel, shareable URL state | Command Center, Observability, Recovery |
| **Prometheus** | Metric query bar with autocomplete and a safe query subset, instant vs range, rate/increase, label filters, parse errors | Observability → Metrics |
| **k9s / Lens / Rancher** | Dense resource tables, context header, namespace filter, status chips, keyboard navigation, detail drawers | Workloads, Clusters, Registry, Incidents |
| **Argo CD / Helm** | Application health, sync/rollout state, revision chips, manifest diff, pause/abort, promote | Deploy, workload Revisions |
| **Datadog / Loki** | Log histogram, facets, live tail, saved searches, structured fields, log-based alerts, retention banner | Observability → Logs |
| **Jaeger / Tempo** | Trace list + span waterfall with durations and service colours, linked from logs | Observability → Traces |
| **Velero / etcd** | Backup coverage, run status, restore points, verification, RPO/RTO, DR drills | Recovery |
| **PagerDuty / incident.io** | Severity, acknowledgement, timeline, ownership, escalation, postmortem | Incidents |
| **Cloud / NOC console** | Region/cluster grid, status LEDs, capacity bars, latency/failover signals, event ticker | Command Center, Clusters |

Do not clone a tool's branding, layout, or colour scheme. Use the idioms because they are legible to operators, then make them STEVEDORE.

### 3.2.2 Minimum visualization inventory

These must exist at launch, be data-driven, and have empty/loading/error states:

1. **KPI stat cards** with sparkline, delta, and a truthful comparison window.
2. **Time-series line/area charts**: traffic, 5xx, p50/p95/p99 latency, CPU, memory, restarts, log volume, backup size/duration.
3. **Stacked bars** by region/severity/level (traffic by region, logs by level, pods by state).
4. **Sparklines** in tables and cards (node CPU, pod restarts, SLO burn).
5. **Donut / segmented bar** for pod state, image severity, rollout health.
6. **Heatmap** for node capacity (node × CPU/mem/disk), pod status over time, log errors by service.
7. **Gauge / bullet** for error budget, RPO/RTO, capacity headroom, disk usage, restore readiness.
8. **Topology graph** for region → cluster → namespace → service → pod relationships, plus a service dependency map. Clickable nodes, status edges, no fake physics.
9. **Node/pod matrix** showing pods per node and pressure; click to the workload.
10. **Incident timeline** with alert, acknowledgement, action, and resolution markers.
11. **Container health timeline** with probe success/failure, restarts, OOM, and state transitions.
12. **Rollout pipeline** with stages, canary percentages, revision chips, pause/abort controls, progress bars.
13. **Revision diff** (textual manifest diff with syntax highlight and change emphasis).
14. **Log histogram** (stacked levels over time) above the log explorer, with a brush/time selection.
15. **Trace waterfall** (span bars, service colours, durations, critical path).
16. **Backup coverage matrix** (cluster × data class) and **restore progress** wizard.
17. **World/region status map** (stylized, not decorative): region dots, health, latency arcs, failover state. If the geographic map is too heavy, use a region grid that carries the same information; do not ship a fake map that does nothing.
18. **Terminal output** itself is a visual: ANSI colour, aligned tables, status columns, streaming indicators.

### 3.2.3 Live data contract

- Simulation ticks every **3 seconds** while visible; charts update on tick, not on a separate fake timer.
- Global **time range** (15m / 1h / 6h / 24h / 7d) and **live/pause** controls. Changing the range re-queries the same state; pausing freezes all panels and shows "paused" clearly.
- **Last updated** timestamp and a subtle live dot (no looping decorative animation).
- **Crosshair + tooltip** on time series; legend toggles series; click a series/point to filter or deep-link where it makes sense.
- **Annotations** on charts for deploys, incidents, restores, and alerts. Hovering shows the event; clicking opens it.
- **Downsampling** for long ranges; never render 10,000 SVG points. Aggregate in a pure selector so charts and tests agree.
- All charts have a **keyboard-accessible data table** or text summary; no information is colour-only.
- Respect `prefers-reduced-motion`: no animated path drawing, no bar easing; values change instantly.
- **No random walk** in the UI layer. Noise lives in the simulation, seeded and testable.
- Charts must be **performance-safe**: SVG for most, canvas only if a heatmap/topology needs it; memoized selectors; no layout thrash.

### 3.2.4 Dashboard craft rules

- Panel chrome: title, unit, range, overflow menu, drag handle visual (if not draggable, don't show a handle), and a "share link" that encodes the view.
- One grid system, one axis style, one tooltip style, one legend style. Consistency is the premium signal.
- Units are explicit (`req/s`, `ms`, `%`, `GiB`, `pods`). No unlabeled axes.
- Zero baselines for counts; latency axes may start at zero; never truncate an axis to exaggerate a change without labelling it.
- Status colours follow the semantic system; series colours are a separate, colour-blind-safe set with labels/patterns.
- Dense but readable: 36-40px table rows, 8px panel padding grid, 11-12px mono labels, 13-14px data.
- Empty states show what would be here and how to make it appear ("No rollouts in this window" + link). Error states say what failed and offer retry.
- Full-screen/expand for any chart; Escape restores.
- The Command Center must look like a NOC wall, not a marketing dashboard: asymmetric panels, a global range, an incident rail, a live event stream, and a status bar that tells the truth.

### 3.2.5 What not to do

- No gradient hero cards, floating 3D shapes, random pastel colours, or stock illustrations inside the console.
- No chart that exists only to fill a grid cell.
- No fake "AI insights" or unlabeled "health score" that cannot be explained.
- No animation that continues when data is paused or the tab is hidden.
- No chart library default theme. Every chart uses the design tokens.

---

## 4. The experience concept

**Setting:** Vela Systems, a fictional growth-stage infrastructure company. Vela runs a multi-region Kubernetes platform for its own product teams: Payments, Checkout, Search, Identity, Growth, Data, and Platform. You are the new SRE on the Platform team. The previous on-call left a handoff note. It is not encouraging.

**Tone:** a senior friend who has been on call too many times. Direct, warm, dry, specific. Never corporate. Never "welcome to your learning journey." Examples:

- "It's 02:14 UTC. Checkout is throwing 502s and the payment team is typing in all caps. You're up."
- "The good news: it's not DNS. The bad news: it's the thing DNS points at."
- "You can fix this with one command. Finding the command is the lesson."
- "That rollout did not go well. Neither did the last one. Let's look at the events."
- "The pager is fake. The muscle memory isn't."

**Core loop:**

```
Read the signal → form a hypothesis → open the terminal → inspect → change state
→ watch the platform react → verify with checks → debrief → next incident
```

The learner should feel the system breathing: pods move, charts tick, alerts fire and clear, rollouts progress, nodes fill up. The dashboard is not wallpaper; it is evidence.

**First 10 minutes:**
1. Sign in (Google in production; demo identity in dev).
2. Shift handoff modal: who you are, what is on fire, what "good" looks like.
3. Guided tour of the shell (skippable, replayable).
4. First incident: a single pod is crashlooping in staging. Fix it with `kubectl logs`, `kubectl describe`, and one change.
5. Debrief: what happened, why, what you'd do differently.
6. The Command Center now shows one green check and a new incident waiting. Hook set.

---

## 5. Product principles

1. **Operate, don't watch.** Every concept is introduced because the learner needs it to fix something.
2. **The terminal is the product, not a widget.** It must feel fast, predictable, and real. Tab completion, history, ANSI colour, resize, copy/paste, keyboard shortcuts.
3. **Consequences are visible.** A command changes state; the dashboard, events, and checks reflect it within a tick.
4. **No fake buttons.** If it says "Scale", it scales. If it says "Rollback", it rolls back. If it isn't built, it isn't shown.
5. **Hard but fair.** The learner should struggle with the problem, never with the UI. Hints are a ladder, not a paywall.
6. **Density with air.** Enterprise operators like data-dense screens, but hierarchy and spacing must still make the next action obvious.
7. **Honest simulation.** Never claim this is a real cluster. Say "simulated cluster" in the product where it matters. The commands and consequences are real to the model.
8. **Premium restraint.** No gradient soup, no random pastel cards, no decorative blobs. Every pixel earns its place.
9. **Accessible by default.** Keyboard, focus, contrast, reduced motion, screen-reader labels, touch targets.
10. **Production seams.** Local-first today, Postgres/Stripe/PostHog/Google ready tomorrow. The demo path must not paint us into a corner.
11. **One app, one personality.** This app is designed from scratch. No sibling-app design, layout, copy, or component inspiration; the stack convention is shared, the product is not.
12. **Synthetic data only.** No real companies, people, customer data, or logos.
13. **Graphs are evidence, not decoration.** Every chart is wired to state, labeled with units, interactive, and explainable. If it does not help someone make an operational decision, it does not ship.

---

## 6. Scope at launch (must-have)

- Public landing page with a live product preview, curriculum, pricing, FAQ, and sign-in CTA.
- Google sign-in integration (real OAuth when env keys exist) plus a clearly labelled demo identity flow for local development.
- 10-tab authenticated operations console + settings.
- **Graphical operations dashboard system**: 18+ chart/visual types, real-tool idioms (Grafana-style time series and panel chrome, Prometheus-style metric query bar, k9s/Lens-style dense tables, Argo-style rollout/revision views, Loki-style log explorer, Jaeger-style trace waterfall, Velero-style backup coverage), all driven by live simulation state.
- Live Command Center with moving metrics, charts, capacity bars, event stream, backup posture, container-health signals, active incidents, chart annotations, global time range, and live/pause.
- Topology and flow views: region → cluster → namespace → service → pod graph, service dependency map, node/pod matrix, incident and health timelines.
- Cluster/node visibility with cordon/drain/uncordon actions that mutate state.
- Workloads explorer with deployments, pods, services, conditions, events, YAML, revisions, **container health**, logs, scale, restart, and rollback.
- Registry with images, tags, digests, layer breakdown, and vulnerability findings.
- Deploy/Orchestration with a real multi-region canary/rolling/blue-green rollout simulation, revision history, diff, pause, promote, abort, and rollback.
- Observability with metric explorer, **full log explorer** (query, filters, live tail, saved searches, log-based alerts), traces, SLO/error-budget views, and alerts.
- **Recovery** workspace with etcd/PVC/registry/config backup policies, backup runs, restore points, verification, RPO/RTO, and guided DR drills.
- Full terminal with `kubectl`, `docker`, `helm`, `etcdctl`, `velero`, `stern`, `crictl`, and Linux basics; virtual filesystem; manifests; tab completion; history; log streaming; rollback and backup commands.
- **12 learning modules, 72 lessons/labs, 20 incidents, 3 capstones, and 2 practical assessments** at launch — the 100-hour path; Module 1 (6 lessons) + 2 incidents free; the rest gated.
- Server-enforced content gating for paid lessons and incidents (paid content is not sent to unentitled clients).
- Stripe Checkout integration when configured; clearly labelled demo activation when it is not. No fake credit-card forms.
- PostHog integration (consent-aware, no raw command text) with a no-op local mode.
- Product tour, shift handoff, empty/loading/error states, toasts, form validation, keyboard command palette.
- Responsive layouts down to 390px; terminal usable on mobile.
- Full documentation set listed in §19.
- `npm run dev` works from a clean clone with no external services.
- `npm run build` passes; automated tests for the simulation engine, shell, graders, backup/restore, and rollback logic pass.

---

## 7. Information architecture

Public:
- `/` — landing
- `/pricing` — plans and FAQ
- `/login` — Google + demo identity
- `/legal/privacy`, `/legal/terms` — plain-language placeholder legal pages (must be honest about being a simulation; no fake legal entity details)

Authenticated console (`/ops`):
1. **Command Center** (`/ops`) — visibility, SLOs, live metrics, on-call, backup posture, container health, shift checklist.
2. **Incidents** (`/ops/incidents`, `/ops/incidents/[id]`) — the problem queue and incident workspace.
3. **Clusters** (`/ops/clusters`, `/ops/clusters/[id]`) — regions, control planes, nodes, capacity, events.
4. **Workloads** (`/ops/workloads`, `/ops/workloads/[cluster]/[namespace]/[name]`) — deployments, pods, services, config, health, revisions, logs.
5. **Deploy** (`/ops/deploy`) — rollout pipeline, canary, promote, abort, revision history, rollback, deploy new version.
6. **Registry** (`/ops/registry`) — images, layers, digests, scans.
7. **Observability** (`/ops/observability`) — metrics, **logs**, traces, SLOs, alerts; deep-linkable logs view at `/ops/observability?view=logs`.
8. **Recovery** (`/ops/recovery`) — backup policies, backup runs, restore points, restore/verify actions, RPO/RTO, DR drills.
9. **Terminal** (`/ops/terminal`) — full-screen shell.
10. **Academy** (`/ops/academy`, `/ops/academy/[module]`, `/ops/academy/[module]/[lesson]`) — learning path, labs, capstones, assessments.
11. **Settings** (`/ops/settings`) — profile, plan, appearance, analytics, simulation reset, shortcuts.
12. **Billing** handled by `/pricing` + Stripe checkout/success.

Global shell: logo, environment/cluster context selector, **global time range + live/pause**, command palette (⌘K), notifications, user menu, sidebar nav, on-call status, plan badge, bottom status bar (context, API latency, UTC clock, sim connection, backup age, build SHA). Mobile: top bar, bottom nav (5 items + More), collapsible panels, a compact range control that does not crowd the header.

The nav always shows lock badges on gated items and a small progress ring for the Academy. The status bar is a hardcore-infra delight, not decoration: it tells the truth about the active cluster, simulation tick, and last successful backup.

---

## 8. Feature specification by tab

### 8.1 Command Center

The "shift at a glance" screen. 30% infrastructure, 70% container signals.

- Header: "Command Center", on-call engineer (you), current shift window, region filter, global range selector (15m/1h/6h/24h/7d) that actually changes every series, live/pause, last-updated timestamp, and a share-view link that encodes filter/range state.
- **Panel chrome** on every panel: title, unit, timeframe hint, overflow menu (expand, copy link, open source tab), and consistent padding. Panels are on one 12-column grid; no orphan cards.
- **Chart annotations** for deploys, incidents, restores, and alert transitions; hover to read, click to open the underlying event.
- **Expand** any chart to a focused panel (Escape restores); keyboard accessible.
- KPI strip: availability, error-budget remaining, ready pods / desired, p99 latency, nodes ready, rollouts in flight, backup coverage, restart rate. Each with a sparkline and a delta.
- **Cluster pulse**: 4-5 region cards with status LED, version, nodes ready, pod count, CPU/memory bars, p99. Click → cluster detail.
- **Traffic & errors**: stacked area/line chart by region, with a second series for 5xx. Custom SVG, not a chart library. Hover crosshair + tooltip; keyboard-accessible data table alternative.
- **Pod state distribution**: donut or segmented bar (Running/Pending/CrashLoop/Completed/Unknown), click filters the event stream or workloads.
- **Node capacity heatmap**: nodes × CPU/mem/disk pressure; click → cluster detail.
- **Error budget burn**: 30-day budget with burn rate, fast/slow windows, and a projection.
- **Active incidents**: up to 3 cards with severity, age, service, status, "Take it" / "Open".
- **Event stream**: live Kubernetes-style events (Scheduled, Pulled, Created, Started, BackOff, Evicted, Unhealthy, ProbeFailed, SnapshotSaved, RestoreStarted) with relative timestamps. Offer a pause button.
- **Container health strip**: top restarting pods, probe failures, OOMKilled counts, last exit codes, and a 60-minute health heatmap. Click → workload/pod detail or incident.
- **Backup & recovery posture**: last successful etcd snapshot, PVC snapshot coverage, registry/config backup age, restore-drill date, RPO/RTO status, and warnings ("prod-euw1: last snapshot 26h ago"). Click → Recovery.
- **Log anomaly card**: error-rate by service from logs, top exception fingerprints, and a "log volume vs baseline" sparkline. This is a signal, not a decorative chart.
- **Rollout strip**: in-flight deployments with progress bars, revision, and region chips; "paused" and "failed" states are visibly different.
- **Shift checklist**: 5 tasks (acknowledge alert, resolve incident, complete a lab, review SLO, verify a backup) with real state.
- Empty state when the sim is fresh: "Nothing is on fire. That won't last." + start first incident.
- All numbers derive from the simulation state, not hard-coded.

### 8.2 Incidents

- Queue: severity (SEV1-4), title, service, region, namespace, age, status (Triage/Investigating/Mitigated/Resolved), owner, gated badge.
- Filters: severity, status, region, service, free/pro. Sort by age/severity.
- Incident workspace:
  - Header with severity chip, status transitions, "Acknowledge" and "Resolve" (Resolve disabled until checks pass; explains why).
  - **The sitrep**: what customers see, what the pager says, blast radius, timeline.
  - **Signals**: metric sparklines, log excerpts (current and `--previous`), container health timeline, probe results, revision history, backup age, alert cards. Each signal deep-links to the relevant tab.
  - **Embedded terminal** with the incident context preselected; command history shared with the main terminal.
  - **Hints**: 3-step ladder, each explicitly "nudge → strategy → concrete". Hints don't auto-reveal the answer.
  - **Runbook**: realistic excerpt with links, but not a copy-paste solution.
  - **Checks**: live checklist ("deployment available", "pods ready", "probe passing", "5xx under threshold", "no OOMKilled in 5m", "rollback verified", "backup current") with pass/fail and a "Re-check" button. Incidents use 3-6 checks.
  - Resolution modal: root cause, what you changed, what to watch, a postmortem draft the learner can edit, XP, next incident.
- Incidents mutate the same simulation state as the dashboard. A resolved incident clears its symptoms and produces events.

Launch incidents (20, five with a backup/restore or rollback focus):
1. **The One-Pod Fire** (staging): CrashLoopBackOff from a bad env var. Free. **Logs, health.**
2. **Image Not Found** (prod-use1): ImagePullBackOff from a typo'd tag. Free. **Registry, events.**
3. **Pending in the Parking Lot** (prod-euw1): unschedulable pods due to requests > node capacity. **Scheduling.**
4. **The Silent Service** (prod-use1): Service selector mismatch → 502s. **Networking.**
5. **OOM at the Gate** (prod-apse1): memory limit too low; containers keep getting OOMKilled. **Health, limits.**
6. **The Stuck Rollout** (prod-use1): readiness probe path wrong; rollout stalls. **Health, rollback.**
7. **DNS Is Always Guilty** (staging): NetworkPolicy blocks CoreDNS; name resolution fails. **Networking, logs.**
8. **Disk Pressure** (prod-euw1): node disk pressure evicts pods; cordon/drain/clean. **Infra, logs.**
9. **The HPA That Couldn't** (prod-use1): HPA can't scale because requests are missing. **Scaling.**
10. **Canary Gone Wrong** (all prod regions): bad image in one region; pause, roll back, promote the good version. **Rollback, orchestration.**
11. **Log Pipeline Backpressure** (prod-use1): the log agent is OOMing under a traffic spike; logs are dropped. **Logs, observability.**
12. **The Rollback That Wasn't** (prod-euw1): a "rollback" moved to the wrong revision; verify history and restore the known-good revision. **Rollbacks, revisions.**
13. **Backup Window Missed** (all prod): the snapshot CronJob has been failing silently for 26 hours. **Backups, jobs, alerts.**
14. **The Restore Drill** (staging): restore a deleted namespace from a PVC snapshot; verify data integrity. **Backups, restores.**
15. **etcd Quorum Loss** (prod-use1): control plane is degraded; recover from an etcd snapshot without losing quorum again. **Infra, DR.**
16. **Certificate Expiry** (edge-gru): an internal TLS cert expires; ingress 502s and service-to-service failures. **Infra, security.**
17. **Noisy Neighbor** (prod-apse1): one team's CPU hog starves another; quotas and limits. **Infra, multi-tenancy.**
18. **Critical CVE in the Base Image** (registry): a critical finding blocks admission; patch the base image and roll out. **Registry, supply chain.**
19. **Node NotReady** (prod-use1): a node goes NotReady; drain it and reschedule without violating PDBs. **Infra.**
20. **Multi-Region Failover** (capstone incident): one region is degraded; shift traffic, restore a namespace, and prove the recovery. **Rollback, backups, failover.**

### 8.3 Clusters

- Region/cluster cards: provider region, Kubernetes version, control-plane health, node count, pod density, CPU/mem/disk, status. A compact **region topology strip** shows clusters and latency/failover links; clicking a cluster opens it.
- **Node/pod matrix**: nodes as rows, pod slots as cells, pressure colour + label; hover reveals pods; click opens the node drawer. This is a real capacity visual, not decoration.
- Cluster detail: control plane panel (API server latency, etcd health/quorum, scheduler, controller manager), node table (status, roles, version, CPU/mem requests vs allocatable, pods, age, taints, kubelet health, disk pressure, last heartbeat), namespace table with quotas, recent events.
- **Node health drawer**: conditions (Ready, MemoryPressure, DiskPressure, PIDPressure, NetworkUnavailable), kubelet/crictl status, top pods by CPU/mem, eviction history, and the last 20 node events. Container health rolls up here when a node is the cause.
- **Backup/recovery summary** for the cluster: etcd snapshot age, PVC snapshot coverage, last restore drill, RPO/RTO status, link to Recovery.
- Node actions: cordon, drain (with eviction preview, PDB check, and confirm), uncordon. Mutations produce events and may reschedule pods. Disabled when unsafe, with an explanation.
- Infrastructure is 30% of the experience; do not let clusters become a read-only table.
- Honest empty/error states ("cluster unreachable" is a simulation state, not a crash).

### 8.4 Workloads

- Toolbar: cluster, namespace, kind, status, search; saved view chips (All, Unhealthy, Recently changed).
- Table: name, kind, namespace, cluster, ready/desired, status, image:tag, restarts, CPU/mem, age. Dense, sortable, keyboard navigable. Row click → detail.
- Detail tabs: **Overview**, **Pods**, **Health**, **Revisions**, **Logs**, **Metrics**, **YAML**, **Config**.
- **Health** tab: probe status over time (liveness/readiness/startup), restart count and reasons, last exit code, OOMKilled history, container state transitions, and a "what changed?" strip (last revision, last config change, last node event). This is the first place an operator looks; make it good.
- **Revisions** tab: ordered history with revision number, image, template hash, replicas, change cause, timestamp, status, and a diff against the current revision. Actions: rollback to this revision (with confirm), view manifest, annotate change cause.
- **Logs** tab: current and previous container logs, level/stream filters, search, tail, download, and a link to the full log explorer.
- Actions: scale (validated integer, 0-50), restart rollout, rollback to previous revision, delete pod (with confirm). Each action mutates state and produces events.
- Demonstrate owner references (Deployment → ReplicaSet → Pods) in a small lineage strip.
- Config: env vars, ConfigMaps, Secrets (values redacted), volumes, probes, resources, HPA. All read from the model.

### 8.5 Deploy / Orchestration

This is the "ship it" screen and the place where new containers visibly spin up across teams and regions.

- Service selector (e.g., `checkout-api`), current version per region, desired version, strategy (Rolling / Canary / Blue-Green), canary percentage.
- Regions: staging, prod-use1, prod-euw1, prod-apse1. Each shows current/desired replicas, progress, health, version.
- **Start rollout** flow: choose image tag, strategy, regions, canary step; validate; preview the change ("this will create 24 pods across 3 regions"); **preflight checks** (image scan, backup age, PDB, capacity headroom); confirm. Progress animates over a short simulated window (not hours), pods are created in state, events stream, success/failure possible based on image health.
- **Promote canary** (0→25→50→100), **Pause**, **Abort**, and **Rollback** actions. Each action has a confirmation that states the blast radius and what will happen to in-flight pods.
- **Revision history** panel: current and previous revisions per region, image digest, change cause, who started it, duration, result, and a **diff** (image, replicas, env, probes, resources) against the current state. Rollback selects a revision, shows the diff and blast radius, then executes and verifies.
- Recent rollouts table with status, started by, duration, result, link to workload and revision.
- Change-freeze banner when a freeze window is active (e.g., peak traffic); starting a rollout requires an explicit override reason and is audited.
- Failure mode: if the selected image is known-bad, canary pods crash, rollout pauses, learner must roll back. Good teaching.
- The learner should see the count of pods rise across regions; the Command Center metrics reflect it.

### 8.6 Registry

- Repositories: `vela/checkout-api`, `vela/payment-gateway`, `vela/search-indexer`, `vela/identity`, `vela/ledger-worker`, `vela/edge-proxy`, plus base images.
- Image list: tag, digest (short + copy), size, layers, last pushed, pulled, scan status (clean/low/medium/high/critical), owner team.
- Image detail drawer: layer stack with sizes, base image, labels, SBOM-style package counts, vulnerability findings (CVE, severity, package, fixed-in), provenance note.
- Actions: "Deploy this image" → pre-fills Deploy; "Copy digest"; "Pull" (updates pulled count/local registry state). No fake "delete from registry" unless implemented.
- `docker pull/push/build` in the terminal updates this view.

### 8.7 Observability

- **Views**: Metrics / Logs / Traces / SLOs / Alerts, each deep-linkable (`?view=logs`), with the active view in the URL so operators can share an investigation.
- **Metric explorer**: service + metric (RPS, p50/p95/p99 latency, 5xx rate, CPU, memory, restarts) + range; chart with hover, legend, threshold line.
- **PromQL-lite query bar**: a deliberately safe subset (`metric{label="value"}`, `rate(...[5m])`, `sum/avg/max/min`, `by (label)`, `increase`, comparisons) with metric + label autocomplete, parse errors that point at the problem, instant/range toggle, and a results table. No arbitrary code execution, no remote Prometheus.
- **Panel tools**: crosshair, legend toggle, threshold line, chart annotation markers, expand, copy link, and a "view as table" fallback for accessibility.
- **Log histogram**: stacked bars by level above the log explorer, with a brush to narrow the time window; the table and chart stay in sync.
- **Trace waterfall**: span bars on a time axis, service colours, critical path emphasis, duration/status, and a span detail panel; clicking a log's trace ID opens it.
- **Log explorer** (first-class, not a textarea):
  - source filters (cluster, namespace, workload, pod, container), level (debug/info/warn/error/fatal), stream (stdout/stderr), time range, and free-text / structured query (`level:error service:checkout-api timeout`).
  - live tail, pause/resume, jump-to-time, and a visible "streaming" indicator; follow a specific pod.
  - expandable rows with timestamp, pod, container, trace ID, request ID, and structured JSON fields; copy line/link.
  - **previous-container logs** for CrashLoop/OOM forensics (`kubectl logs --previous` equivalent).
  - saved searches and **log-based alert rules** (e.g., "error count > 20 in 5m for checkout-api") that create an alert and can page.
  - retention banner ("7-day retention; 2.1 GB/day; 14% of ingest budget") and a log-volume-by-service chart. This is how you teach cost and retention, not just regex.
  - no raw secrets; redact common secret patterns in the demo data.
- **Traces**: list of recent traces (ID, service, duration, status), waterfall detail with spans. At least 6 synthetic traces; selection is real to the model. Link a log line to its trace.
- **SLOs**: availability and latency objectives per service, error budget, burn rate, 30-day trend, and a link to the incident that burned it.
- **Alerts**: firing/pending/resolved, severity, source, "Acknowledge" and "Silence 1h" actions (mutate alert state), link to incident.
- The page is evidence for incident work, not a separate toy.

### 8.8 Recovery

The "what happens when the worst day happens" workspace. Infrastructure weight lives here.

- Header: **RPO/RTO posture** (target vs actual), next scheduled backups, last successful restore drill, and a plain-language "are we recoverable?" verdict.
- **Coverage matrix**: clusters × data classes (etcd, PVC/volume data, registry metadata, Kubernetes config, secrets) with status, last successful backup, age, retention, and encryption/immutability flags. Cells are clickable to the policy or run.
- **Backup policies**: per cluster/namespace, schedule (cron), retention (daily/weekly/monthly), target (object storage bucket, simulated), encryption, immutability, include/exclude selectors, verification cadence. Actions: edit schedule/retention, pause/resume, run now.
- **Backup runs**: status (Running/Succeeded/Failed/Partial), started, duration, size, checksum, verification result, error summary, log link. Failed runs explain why (e.g., "PVC snapshot driver timeout", "S3 credentials expired").
- **Restore points**: timestamp, scope, data class, size, verified, immutable, restore-drill result. Actions: restore, verify, inspect contents (namespace/PVC/config list), delete if policy allows.
- **Restore flow**: choose restore point → target (same cluster / staging / new namespace) → preflight (capacity, version compatibility, PDB, conflicts) → typed confirmation → progress → verification checks (object counts, checksums, pod readiness, app smoke check) → result. A partial restore is allowed but clearly marked; no silent success.
- **DR drills**: guided scenarios — "restore one namespace from a PVC snapshot", "recover the control plane from etcd", "fail over a region". Each has a timer, checklist, RPO/RTO measurement, and a debrief. Drills mutate state, create events, and produce a score.
- **Restore history / audit**: who restored what, from which point, into which target, result, and duration. Immutable audit trail in production; local in the sim.
- **Honest simulation**: no real object storage or etcd is touched. The engine models snapshots, checksums, and restore verification; the copy says "simulated restore" where it matters.
- Empty state: "No restore points yet. A backup you've never restored is a rumour." + create a policy.
- This tab is Pro-gated; free users see the posture summary and a useful paywall, not a blank screen.

### 8.9 Terminal

Full-screen, xterm.js, dark terminal skin that matches the product. Tabs/session concept: one persistent session is enough; add a second "scratch" session if cheap. Toolbar: cluster/namespace context, font size, clear, reset session, help. Mobile: a floating "keyboard" bar with Tab, Ctrl, Esc, arrows, pipe for xterm usability.

The command engine is a deterministic interpreter over the simulation state, not a real shell. It supports:

**Kubernetes**
- `kubectl config get-contexts`, `use-context`, `current-context`
- `get` for pods, deployments, replicasets, statefulsets, daemonsets, services, endpoints, ingress, nodes, namespaces, events, configmaps, secrets, hpa, jobs, cronjobs, pv, pvc, volumesnapshot across `-n`, `-A`, `-o wide|yaml|json|name`, label selectors, `--sort-by`, `--watch` (live refresh in terminal), `--show-labels`
- `describe` for all common resources, with realistic Events sections, Conditions, and container state/last-state details
- `logs` with `-f` (streams simulated lines), `--tail`, `--since`, `--timestamps`, `-c`, `--previous` (crash/OOM forensics), `-l` (selector across pods)
- `exec -it <pod> -- <cmd>` with a mini container filesystem (`sh`, `ls`, `cat`, `env`, `ps`, `df`, `curl localhost/healthz`, `exit`)
- `apply -f <file>` / `apply -f -` (heredoc), `diff -f <file>`, `create -f`, `delete`, `scale`, `set image`, `set env`, `rollout status|history|undo|pause|resume|restart`, `wait`, `expose`, `port-forward` (displays a message and holds a simulated port), `top`, `cordon`, `uncordon`, `drain`, `taint`, `label`, `annotate`, `patch` (strategic merge subset)
- `auth can-i` (RBAC checks), `explain` (short offline docs)
- YAML parser and validator for common manifests; clear errors for missing `apiVersion`, `kind`, `metadata.name`, bad indentation (parser errors), unknown fields (warning).

**Docker**
- `docker ps -a`, `images`, `pull`, `push`, `tag`, `build -t` (reads a virtual Dockerfile), `run` (`-d`, `-p`, `-e`, `--name`, `--memory`, `--cpus`, `-v`, `--restart`, `--health-cmd`), `logs` (`--tail`, `--since`, `-f`), `exec`, `inspect`, `stats` (snapshot), `stop`, `start`, `restart`, `rm`, `rmi`, `history`, `events` (recent lifecycle events)
- `docker inspect --format '{{.State.Health.Status}}' <container>` for health checks
- `docker compose up/down/ps/logs` against a virtual compose file
- `docker system df`, `prune` (with confirm-style message; does not actually delete without `-f`)

**Helm**
- `helm list`, `status`, `history`, `install`, `upgrade`, `rollback`, `uninstall` against simulated releases; releases map to deployments and revisions.

**Backup / recovery**
- `etcdctl snapshot status|save|restore` against the simulated control-plane backup store; `restore` requires a target and typed confirmation.
- `velero backup create|get|describe|logs|restore get|create` (subset), with schedules, includes/excludes, and restore results.
- `kubectl get volumesnapshot`, `kubectl describe volumesnapshot`, `kubectl get backup`, `kubectl get restore` for the Vela backup CRDs.
- `vela backup list|create|verify|restore`, `vela dr drill` as an internal platform convenience; these map to the same engine, not a separate fake.
- `backup` / `restore` commands accept `--dry-run` and print a preflight; no silent destructive actions.

**Logs / health**
- `stern <pod-prefix> -n <namespace> --since 5m` for multi-pod log tailing; `kubectl logs -l app=... --previous` for crash forensics.
- `journalctl -u kubelet --no-pager | tail`, `journalctl -u containerd`, and `dmesg | tail` (simulated) for node-level health.
- `crictl inspect <container>` exposes container state, exit code, and probe results.
- `kubectl exec <pod> -- curl -s localhost:8080/healthz` to verify a probe target by hand.

**Runtime/infra**
- `crictl ps`, `crictl pods`, `crictl images`, `crictl logs`, `crictl inspect`
- `systemctl status kubelet|containerd`, `journalctl -u kubelet --no-pager | tail`
- `ls`, `cd`, `pwd`, `cat`, `echo`, `export`, `env`, `whoami`, `hostname`, `date`, `uname -a`, `ps`, `top` (snapshot), `df -h`, `free -m`, `ss -lntp`, `ip addr`, `curl` (service endpoints), `dig`/`nslookup`, `ping` (simulated), `grep`, `head`, `tail`, `wc`, `sort`, `uniq`, `jq` (subset)
- Pipes (`|`) for the common text filters; `>` redirection to virtual files; `&&`.
- `help`, `man kubectl` (short), `clear`, `history`, `exit`.
- Unknown command: honest error + nearest suggestion. No hallucinated output.

**Terminal UX**
- Tab completion for commands, subcommands, resource names, namespaces, labels, file names.
- Persistent history (localStorage, capped), Ctrl+R reverse search.
- Copy/paste, selection, Ctrl+L, Ctrl+C, Ctrl+D, arrow keys.
- `--watch` updates in place; `-f` streams with a visible "streaming" indicator and Ctrl+C to stop.
- Command output is sanitised before rendering; the terminal never executes host commands.
- A "command of the moment" hint line in lab/incident context, not autoplay.
- Optional "safe mode" for destructive commands: require typing the resource name or `--force`, just like real ops.

### 8.10 Academy

- Learning path: **12 modules, 72 lessons/labs, 20 incidents, 3 capstones, 2 practical assessments** — the 100-hour path. Each module has a title, promise, skills, estimated time, difficulty, and a free/pro marker.
- Module page: concept summary, lesson list, progress, "why this matters" artifact, completion badge, and the incident(s) that exercise the module's skills.
- Lesson page: 10-20 minute concept read (short, opinionated), 25-45 minute terminal lab, hints, checks, debrief, and "next drill". Some lessons are 60-90 minute deep labs (scheduling, backups, etcd recovery).
- **Capstones**: long-form, multi-step shifts with a brief, a real artifact, 5-8 checks, and a written debrief. They are not quizzes.
- **Assessments**: two practical exams (Container Operations, Platform Operations) with a time box, a clean cluster, and a scored rubric. No multiple-choice-only assessment.
- **Spaced review**: a "drill deck" of 10-15 minute command/decision drills pulled from completed modules, due on a simple schedule. The learner can see why a card is due.
- Free: Module 1 (6 lessons) + two incident labs; Pro: modules 2-12 + all incidents + all regions/advanced scenarios + capstones + assessments.
- Lab validation: state predicates + optional command evidence; "Check work" returns specific failures ("2/3 pods ready; one is Pending because requests exceed allocatable CPU"), never just "incorrect".
- Progress, streak, time-on-task, skills radar, readiness score, backup/restore drills, and a shareable (local-only) "shift card" summary at milestones.
- Gating server-enforced for paid lesson content; locked pages show a useful outline + upgrade CTA, not a blank wall.
- Content search/filter by module, skill, difficulty, free/pro, lab type.
- Empty state for a new learner: "You haven't broken anything yet."

### 8.11 Settings

- Profile: name, email, avatar (from Google/demo), role, timezone.
- Plan: current plan, renewal (simulated), manage billing (Stripe portal if configured; demo state otherwise), cancel (honest confirmation; downgrade takes effect at period end in the copy even if simulated).
- Appearance: dark / light / system, reduced motion, density (comfortable/compact) — all applied globally and persisted.
- Analytics: PostHog consent toggle, "what we collect" explanation.
- Notifications: incident severity threshold, rollout failures, backup failures, log-based alerts, weekly shift report (local only). All toggles actually change what appears in the notification centre.
- Simulation: pause live data, reset cluster state, reset all progress including backups/restore points (two-step confirm), export progress JSON, import (nice-to-have).
- Keyboard shortcuts reference.
- Sign out.
- About: version, build SHA (if available), simulation disclaimer, credits.

---

## 9. Simulation engine

### 9.1 Model

A deterministic, tick-based state machine:

- `clock` (simulated UTC), `tick` number, `paused`.
- `regions[]` → `clusters[]` → `nodes[]`, `namespaces[]`, `workloads[]` (deployments/statefulsets/daemonsets/jobs), `pods[]`, `services[]`, `ingresses[]`, `configMaps[]`, `secrets[]`, `hpa[]`, `pvcs[]`, `volumeSnapshots[]`.
- `images[]` (registry), `releases[]` (helm), `alerts[]`, `events[]`, `incidents[]`, `slos[]`, `teams[]`, `rollouts[]`.
- **Release state**: `deploymentRevisions[]` (revision number, image, template hash, replicas, change cause, author, timestamp, status), `rollouts[]` with phase/strategy/steps, and `changeFreezes[]`.
- **Health state**: `healthChecks[]` per container (probe type, endpoint, interval, consecutive failures, last result, history), `containerStates[]` (running/waiting/terminated, reason, exit code, started/finished, restart count, last state), and `oomEvents[]`.
- **Log state**: `logSources[]`, `logEntries[]` as a bounded ring buffer per service/pod (2,000-5,000 lines), with level, stream, timestamp, message, structured fields, trace ID, request ID, and `previous` entries for crashed containers. Log volume time series per service.
- **Recovery state**: `backupPolicies[]` (schedule, retention, target, encryption, immutability, scope), `backupRuns[]`, `restorePoints[]` (data class, scope, checksum, verified, size), `restoreJobs[]`, `drDrills[]`, `auditLogs[]`.
- Time series ring buffers per cluster/service (60-180 points) for traffic, errors, latency, CPU/mem, restarts, log volume, and backup size, generated from seeded noise + scenario modifiers.
- A seeded PRNG (mulberry32 or similar) so screenshots/tests are reproducible.
- Tick every 3s (configurable) when the tab is visible; pause on hidden tab. Metrics update; alerts transition; pods reconcile toward desired replica count; health probes run; rollouts advance; backup schedules fire; incidents can escalate if ignored (optional).
- React state via `useReducer` + context. Persist the simulation state to localStorage with a schema version and migration/reset path. Cap log entries to keep the payload under ~2MB; the rest is regenerated deterministically.
- Commands are pure functions `(state, args) => { nextState, output }` so they are testable in Node without a browser.
- **Chart selectors** are pure functions too: `series(state, {metric, filters, range, step})`, `topology(state)`, `healthTimeline(state, podId)`, `coverageMatrix(state)`. They return chart-ready data with units, labels, and annotation markers. This keeps graphs, tables, terminal summaries, and tests on the same numbers.
- **Downsampling/aggregation** happens in selectors, not in components. The UI never invents a data point.

### 9.2 Seed world

Fictional company **Vela Systems**. Regions:

| Cluster | Region | Purpose | Nodes | Approx pods |
|---|---|---|---|---|
| `prod-use1` | us-east-1 | primary prod | 8 | 96 |
| `prod-euw1` | eu-west-1 | EU prod | 6 | 68 |
| `prod-apse1` | ap-southeast-1 | APAC prod | 5 | 52 |
| `staging-usw2` | us-west-2 | staging | 4 | 38 |
| `edge-gru` | sa-east-1 | edge/canary | 3 | 18 |

Namespaces: `payments`, `checkout`, `search`, `identity`, `growth`, `data`, `observability`, `platform-system`, `kube-system`.

Teams: Payments, Checkout, Search, Identity, Growth, Data, Platform. Each has an owner, on-call handle, and service catalog.

Services/workloads (approx 18-24 deployments, not 200 unique services):
`checkout-api`, `checkout-web`, `payment-gateway`, `ledger-worker`, `fraud-scorer`, `search-indexer`, `search-api`, `identity-api`, `session-cache`, `growth-experiments`, `email-dispatch`, `analytics-ingest`, `edge-proxy`, `otel-collector`, `prometheus`, `grafana`, `cert-manager`, `ingress-nginx`, `external-dns`, `vela-operator`.

Each workload has a realistic image, tag, digest, replicas, requests/limits, probes, env, volumes, HPA, and recent events. Pod names are hashed (`checkout-api-7d9c8f6b5-x2k4p`). Node names are realistic (`ip-10-42-17-8.us-east-1.compute.internal`).

Metrics: CPU/memory per node/pod, RPS/p50/p95/p99/5xx per service, restart counts, availability, error budget. Values look plausible (not random spikes every second). Incidents apply modifiers (e.g., 5xx = 0.28, p99 = 2.4s) until resolved.

**Releases:** each deployment has 3-8 revisions with realistic change causes ("rollout: checkout-api v2.14.1", "hotfix: raise memory limit", "revert: bad readiness probe"), one known-bad revision per seeded failure scenario, and a current revision. Rollback uses this history; a rollback to the wrong revision is a real incident (#12).

**Container health:** every workload has liveness/readiness/startup probes (some deliberately wrong for incidents), restart counts, last exit codes, and a short health timeline. `CrashLoopBackOff`, `OOMKilled`, `ImagePullBackOff`, `Pending`, `Evicted`, and probe failures are first-class states with evidence, not just labels.

**Logs:** 2,000-5,000 realistic lines per active service/pod, generated from templates with request IDs, trace IDs, latency, status codes, and occasional stack traces. Retain `previous` lines for restarted containers. Seed a few error fingerprints (timeout, connection refused, OOM, 502) that correlate with incidents. Log volume tracks traffic; the log pipeline incident (#11) drops lines and raises a visible gap.

**Backups:** every cluster has an etcd snapshot schedule and a PVC snapshot policy; one cluster intentionally has a stale snapshot (26h) for incident #13. Restore points have checksums and verification status. At least one seeded restore drill succeeds and one is "never run" so the UI can show honest posture. Recovery is not a static settings page; backup runs tick, fail, and can be restored.

The 30/70 split is visible in the data: infrastructure (nodes, etcd, backups, network) is roughly 30% of the seeded signals and incidents; containers/orchestration (images, workloads, pods, rollouts, health) are roughly 70%.

### 9.3 Grading

- A check is a predicate over state + optional required command evidence.
- Check results include a human explanation and the current observed value.
- Lessons have 1-3 checks; incidents 3-6; capstones 5-8. All must pass to complete.
- No client-side leak of paid solutions: server-gated content; solution/hint data for free labs is fine, for paid labs the page is gated server-side before render. (True server-side grading is a production follow-up; see technical design.)
- XP/readiness is derived, not manually stored: lessons (10-25 XP), labs (25), incidents (50-150), capstones (250), assessments (400), backup/restore drills (75), module completion (100). Readiness = weighted skill coverage, not just XP. A learner cannot be "100% ready" by replaying one easy lab.

### 9.4 State actions (UI and terminal share them)

`scaleWorkload`, `restartRollout`, `rollbackWorkload`, `rollbackToRevision`, `pauseRollout`, `resumeRollout`, `abortRollout`, `deletePod`, `cordonNode`, `drainNode`, `uncordonNode`, `applyManifest`, `createNamespace`, `setEnv`, `setImage`, `patchResources`, `runHealthProbe`, `acknowledgeAlert`, `silenceAlert`, `startRollout`, `promoteCanary`, `rollbackRollout`, `createBackup`, `verifyBackup`, `restoreBackup`, `restoreVolumeSnapshot`, `runDrDrill`, `resolveIncident`, `buildImage`, `pullImage`, `runContainer`, etc.

Each action returns events and a diff that the UI can animate. Destructive actions (restore, drain, rollback, delete) require a typed confirmation and produce an audit entry.

---

## 10. Terminal specification (technical + security)

### 10.1 Why simulated, not a real shell

A real `docker`/`kubectl` shell requires a privileged server, a container runtime, a Kubernetes cluster, per-user isolation, timeouts, and a cleanup story. That is a huge security and cost surface for a learning app, and it cannot run reliably inside a stateless Next.js deployment or a Podman container without extra orchestration.

The product value is the **consequence model**, not root access. We simulate a cluster faithfully enough that commands, manifests, state transitions, and errors teach the real thing. The terminal is clearly labelled "simulated cluster" in the status bar and on the terminal welcome banner.

Production follow-up (documented, not built now): optional real sandbox workers (gVisor/Firecracker) behind a queue, with per-session limits, for "live cluster" premium labs. The shell parser and UI are designed so a backend executor can replace the local engine.

### 10.2 Implementation

- `@xterm/xterm` + `@xterm/addon-fit` (lazy-loaded client component; no SSR).
- A pure `Shell` class: tokenizer → parser → command registry → renderer. Supports quoted strings, flags, `-n`, `-A`, `-l`, `-o`, `--`, pipes, `&&`, redirection, heredocs.
- Output as structured strings with ANSI spans; a renderer converts to terminal colours.
- Virtual filesystem: `/home/sre/...`, `/etc/kubernetes/...`, lab manifests. `cat`, `ls`, `cd`, `pwd`, `echo > file`, heredoc.
- YAML via `yaml` package, parsed client-side; validation messages mimic kubectl (without pretending to be identical).
- Async command handling with a cancellable stream for `logs -f` / `--watch`.
- xterm accessibility: `screenReaderMode` when preferred; aria-live announcements for command completion; high-contrast theme.

### 10.3 Command quality bar

- Every documented command works, or `help` does not list it.
- Unknown flags produce an explicit error, not a silent ignore.
- Destructive commands require confirmation or `--force`, mirroring real risk.
- Output columns align; `-o wide` adds columns; `-o name` prints `resource/name`.
- `describe` has Events, Conditions, and Containers sections.
- `apply` can create/update a Deployment, Service, ConfigMap, Namespace, HPA; provide helpful validation errors.
- `logs` are plausible and tied to the pod's current state (CrashLoop shows the previous crash; ImagePullBackOff has no logs; OOM shows the last lines before the kill). `--previous` never lies.
- `rollout history` and `rollback` are consistent with the revision model; rolling back to revision N actually restores that template and produces a new revision.
- `etcdctl`/`velero`/`vela backup` operate on the same restore-point model as the Recovery UI; checksums, scope, and verification results match. Restores are not instant magic: they show progress, preflight, and verification.
- `describe` shows container state, last state, exit code, restart count, probe configuration, and recent probe failures.
- No real host access. No `eval`, no network from commands. `curl` only resolves simulated services. No command can read a secret value that the UI would redact.

---

## 11. Curriculum — the 100-hour path

**Structure:** 12 modules × 6 lessons = **72 lessons/labs**, **20 incidents**, **3 capstones**, **2 practical assessments**, **4 spaced-review drills**, plus onboarding.

**Time budget (≈100 hours):**

| Block | Count | Avg time | Total |
|---|---:|---:|---:|
| Lessons/labs | 72 | 45 min | 54 h |
| Incidents | 20 | 75 min | 25 h |
| Capstones | 3 | 4 h | 12 h |
| Practical assessments | 2 | 2 h | 4 h |
| Spaced-review drills | 4 | 1 h | 4 h |
| Onboarding + setup | 1 | 1 h | 1 h |
| **Total** | | | **100 h** |

This is a deliberate average. Some lessons are 20-minute reads with a 25-minute lab; some are 90-minute deep labs (scheduling, logs at scale, etcd recovery, restore drills). The path is long because the promise is not "Kubernetes in a weekend." The promise is **operational confidence**.

**Module 1 — Container Fundamentals (6 lessons) [FREE]**
1. What a container actually is (namespaces, cgroups, not a tiny VM).
2. Images, layers, tags, digests: the inventory problem.
3. Your first Dockerfile: build, run, inspect.
4. Ports, env, volumes: making a container useful.
5. Container lifecycle, exit codes, restart policies, and logs.
6. Debugging a container that dies immediately (logs, inspect, exec).

**Module 2 — Images, Builds & Registries (6 lessons)**
1. Multi-stage builds and smaller images.
2. Layer caching, build context, and reproducible builds.
3. Registry mechanics: pull, tag, push, digest, retention.
4. Image scanning, CVEs, SBOM, and provenance.
5. Immutable tags and promotion pipelines.
6. Lab: ship a bad image and trace it back through the registry.

**Module 3 — Container Networking (6 lessons)**
1. Network namespaces, veth, bridge, and port mapping.
2. Container DNS and service discovery.
3. Overlay networks and the CNI mental model.
4. Egress, ingress, NAT, and load balancing.
5. Network debugging: curl, dig, ss, and packet capture (simulated).
6. Lab: a service that cannot reach its dependency.

**Module 4 — Container Storage & State (6 lessons)**
1. Writable layers and ephemeral storage.
2. Volumes, bind mounts, tmpfs.
3. Stateful workloads and stable identity.
4. PVs, PVCs, StorageClasses, and access modes.
5. Snapshots, cloning, and application-consistent backup hooks.
6. Lab: a stateful service loses data; find out why, then restore it.

**Module 5 — Kubernetes Foundations (6 lessons)**
1. API object model, desired state, and reconciliation.
2. Pods, ReplicaSets, Deployments: the ownership chain.
3. Your first manifest: apply, diff, validate, delete.
4. Namespaces, labels, selectors, annotations.
5. Services and cluster DNS.
6. Reading events, conditions, and status like a detective.

**Module 6 — Scheduling, Resources & Node Health (6 lessons)**
1. Requests, limits, and QoS classes.
2. Pending pods: capacity, affinity, taints, tolerations.
3. Node pressure, eviction, kubelet, and NotReady.
4. Quotas, LimitRanges, and PodDisruptionBudgets.
5. Capacity planning, headroom, and bin-packing.
6. Lab: drain a node without breaking the service.

**Module 7 — Configuration, Secrets & Container Health (6 lessons)**
1. ConfigMaps, Secrets, and the env-from-file trap.
2. Liveness, readiness, and startup probes.
3. Container states, exit codes, restart loops, and health forensics.
4. OOMKilled, memory limits, and graceful degradation.
5. Graceful shutdown, preStop, and terminationGracePeriod.
6. Lab: fix a probe that is killing a healthy app.

**Module 8 — Services, Ingress & Network Policy (6 lessons)**
1. ClusterIP, NodePort, LoadBalancer.
2. Ingress, TLS, routing, and certificate expiry.
3. CoreDNS and service discovery failures.
4. NetworkPolicy: default deny without breaking DNS.
5. Traffic shifting, mTLS, and service-mesh concepts.
6. Lab: 502s from a selector/endpoint mismatch.

**Module 9 — Rollouts, Rollbacks & Release Engineering (6 lessons)**
1. Rolling updates, maxSurge, maxUnavailable.
2. Revisions, change cause, history, and diff.
3. Rollback semantics and how to verify a rollback actually worked.
4. Canary, blue-green, and progressive delivery.
5. Failed-rollout forensics, pause/abort, and change freezes.
6. Lab: roll back a bad release across three regions.

**Module 10 — Observability: Logs, Metrics, Traces & SLOs (6 lessons)**
1. The four signals: logs, metrics, events, traces.
2. Structured logging, log pipelines, retention, and cost.
3. Log search, previous logs, correlation IDs, and saved queries.
4. RED/USE metrics and dashboards that answer questions.
5. SLOs, error budgets, and burn rates.
6. Alerting, paging, triage, and log-based alerts.

**Module 11 — Backup, Restore & Disaster Recovery (6 lessons)**
1. What to back up: etcd, PVCs, registry, config, secrets.
2. Backup schedules, retention, immutability, and encryption.
3. etcd snapshots and control-plane recovery.
4. Volume snapshots and application-consistent backups.
5. Restore drills, RPO/RTO, and verification.
6. Lab: restore a namespace and prove integrity.

**Module 12 — Enterprise Multi-Tenancy, Security & Operations (6 lessons)**
1. Namespaces as tenancy boundaries (and where they leak).
2. RBAC, service accounts, and least privilege.
3. Supply chain, admission control, and policy.
4. Multi-region architecture, failover, latency, and blast radius.
5. Runbooks, postmortems, change management, and on-call.
6. Capstone prep: operate a full platform shift.

**Capstones (3)**
1. **First Ship** — containerize a service, push it, deploy to staging, wire health checks and logs, then roll back a bad revision on purpose and verify it.
2. **Release Week** — run a multi-region canary, hit a bad image, pause/abort, roll back, handle the incident, write the postmortem, and review the SLO damage.
3. **Disaster Day** — restore a namespace from a volume snapshot, recover the control plane from an etcd snapshot, fail over a region, and prove RPO/RTO with evidence.

**Assessments (2)**
- **Container Operations Practical** (2 h): build, inspect, run, debug, network, health, logs.
- **Platform Operations Practical** (2 h): scheduling, rollouts, rollback, observability, backup/restore, incident response.

**Spaced review (4 drills × 1 h)**
Pulled from completed modules: command recall, failure triage, log reading, rollback/restore decisions. Due dates are transparent; no dark-pattern streak pressure.

**Free vs Pro**
- **Free:** Module 1 (6 lessons), 2 incidents, staging cluster, full terminal, read-only prod views, log viewer read-only.
- **Pro:** Modules 2-12, all 20 incidents, all clusters, deploy/rollback, full Observability, Recovery, capstones, assessments, spaced review, progress export.

**Content quality bar**
Every lesson must have (a) a real workplace artifact, (b) at least one command the learner must run, (c) one judgment call, (d) a debrief that connects to the next lesson, and (e) a measurable check. Every incident must have evidence that supports more than one hypothesis, a root cause the learner can prove, and a debrief that names the systemic fix. No filler, no "read this and click next," no quiz-only lessons.

---

## 12. Monetization

Plans:
- **Apprentice (Free):** Module 1 (6 lessons), 2 incidents, staging cluster, terminal, read-only prod views, read-only log viewer, community-style hints.
- **Operator (Pro):** $24/month or $199/year (save ~31%). All **12 modules, 72 lessons/labs, 20 incidents, 3 capstones, 2 assessments**, all clusters, deploy/rollback, full Observability, Recovery, progress export, priority hints. The 100-hour path.
- **Platform Team:** $99/month for 5 seats, shared billing, team progress (production follow-up), dedicated onboarding call. For launch, implement the plan card and Stripe price wiring; team seat management can be a documented follow-up if not real. Do not show fake team dashboards.

Rules:
- No credit card for free. Clear "cancel anytime". No fake countdowns or dark patterns.
- Paywall is a useful outline, not a dead end. Show exactly what unlocks.
- Gating is server-enforced for paid lessons/incidents (cookie entitlement).
- Stripe Checkout when `STRIPE_SECRET_KEY` and price IDs exist; otherwise a clearly labelled "demo activation" that writes a signed entitlement cookie. **Never render a fake card form.**
- After checkout success, verify the session server-side, set entitlement cookie, show a success page with a receipt-like summary.
- Billing portal if configured; demo plan manager otherwise.
- Prices are env-configurable so they can change without a code deploy.

---

## 13. Auth

- Google OAuth 2.0 Authorization Code flow when `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` are configured. Server-side token exchange, state + PKCE, signed HttpOnly session cookie.
- Without credentials, `/login` offers two clearly labelled demo identities ("Maya Chen — SRE II", "Sam Rivera — Platform Engineer") and a "Use demo identity" button. This is the default local path.
- No passwords. No magic links. No open redirects.
- Session JWT-ish payload signed HMAC-SHA256 with `AUTH_SECRET`; 7-day expiry; `SameSite=Lax`; `Secure` in production; rotate secret invalidates sessions.
- `/ops/*` checks the session server-side and redirects to `/login?next=...`.
- Sign out clears the cookie and returns to landing.
- No database: profile + entitlement live in the signed cookie; production schema stores users/orgs/subscriptions.

---

## 14. Data & persistence

**Now:** local-first. Seed data lives in JS modules. Simulation state + progress + preferences persist in localStorage (`stevedore:v1:*`). Server routes handle auth, entitlement, Stripe, health. No Postgres required for `npm run dev`.

**Production (documented, not required now):** PostgreSQL per the shared portfolio policy; this app gets its own database and tables. Full DDL + ERD in `data_schema.md` and `db/schema.sql`:
- tenants: organizations, users, memberships, invites
- platform model: regions, clusters, nodes, namespaces, workloads, pods, containers, container_state_history, health_probes, services, images, image_layers, scan_findings, alerts, slos, rollouts, deployment_revisions, change_freezes
- learning: modules, lessons, lesson_steps, lab_attempts, lab_checks, incidents (content), incident_attempts, incident_evidence, runbooks, postmortems, assessments, assessment_attempts, skills, user_skills, spaced_review_items, streaks
- recovery: backup_policies, backup_runs, restore_points, restore_jobs, volume_snapshots, etcd_snapshots, dr_drills, restore_verifications
- billing: plans, subscriptions, entitlements, invoices, stripe_events
- ops: audit_logs, feature_flags, analytics_events (or PostHog only), saved_log_searches, log_alert_rules
- Multi-tenant `org_id` on every tenant-owned table; indexes for the dashboard queries; check constraints for enums; timestamps; soft deletes where appropriate.
- Repository interfaces in code (`lib/repos/*`) make the swap to Postgres additive, not a rewrite. In local mode, the "repo" is the simulation/localStorage.

**Telemetry boundary (important):** do not put high-volume logs, metrics, or traces in Postgres. Production uses object storage/Loki for logs, Prometheus for metrics, and Tempo/Jaeger for traces. Postgres stores **metadata**: log sources, saved searches, alert rules, retention policies, links to trace IDs, and audit records. The local sim keeps bounded in-memory buffers. This keeps the schema honest and the bill survivable.

A "reset simulation" action clears the local namespace (including backups/restore points) without touching auth.

---

## 15. Analytics, demo, and experiments

- PostHog via `posthog-js`; initialize only if `NEXT_PUBLIC_POSTHOG_KEY` exists and the user has not opted out. No key = silent no-op.
- Events: `landing_viewed`, `sign_in_started/completed`, `onboarding_completed`, `tour_started/step/completed`, `lesson_started/completed`, `lab_check_passed/failed`, `incident_opened/acknowledged/resolved`, `terminal_command_run` (command family only, never raw arguments, logs, or file contents), `cluster_action`, `rollout_started/paused/rolled_back`, `revision_viewed`, `chart_range_changed`, `panel_expanded`, `chart_annotation_opened`, `log_search_run` (query length/has-filters only, never the query text), `log_saved_search_created`, `backup_run`, `restore_started/completed`, `dr_drill_completed`, `paywall_viewed`, `checkout_started/completed`, `plan_activated`, `settings_changed`.
- No PII in event properties beyond plan/role; no raw command text, log lines, or backup contents; no email in PostHog; respect Do Not Track and the settings toggle.
- Product tour: custom, accessible, 8-10 steps: shell → command center → incidents → terminal → logs → deploy/rollback → recovery → academy → settings. Replayable from Help menu and Settings.
- "Shift handoff" onboarding modal (first login): context, three goals, choose experience level (new to K8s / comfortable / here to break things) which sets the starting module but does not lock anything.
- No A/B testing at launch. Track, don't experiment on the learner.

---

## 16. Design direction

**Concept:** "The night shift at a well-run port." An operations console built by people who actually use k9s, Grafana, and a terminal. Industrial, warm, precise — not a cyberpunk toy, not a generic SaaS dashboard.

**Identity**
- Wordmark: `STEVEDORE` in a tight grotesque, with a small container-stack glyph (three offset rectangles forming a ship's stack / crane hook). Maybe a subtle `//` separator.
- Product voice: SRE buddy. Short sentences. Specific nouns. Dry humour, never goofy.
- Visual motifs: hairline rules, corner ticks, status LEDs, monospace metadata, coordinate labels, a faint blueprint grid on empty states, shipping-container corrugation as a subtle texture only in the landing hero.
- No stock photos, no 3D blobs, no purple gradients.

**Colour system** (dark default; light "blueprint" theme)
- Canvas: `#0B0F0E` (deep green-black), surface `#111715`, raised `#17201C`, overlay `#1D2723`.
- Ink: `#ECF0E9` primary, `#A7B4AA` secondary, `#738077` muted.
- Rules: `#26322C` subtle, `#34443B` strong.
- Signal lime: `#C8F169` (primary action/healthy), hover `#D6F88A`, on-signal `#10150F`.
- Hazard amber: `#F2B84B` (warning/degraded).
- Alarm coral: `#FF6F61` (critical/destructive).
- Ice blue: `#7CC7E8` (informational/latency).
- Violet? No. Keep the palette tight.
- Light: canvas `#F4F1E8`, surface `#FBF9F2`, ink `#131A16`, rules `#D8D2C2`, signal `#3F6B18`, coral `#B23A2E`, amber `#9A6A12`, ice `#23657F`.
- WCAG AA for all text/background pairs; status is never colour-only (dot + label + icon).

**Typography**
- Display/UI: `Archivo` (600/700/800, tight tracking on headings). Sturdy, industrial, not Inter.
- Data/terminal: `IBM Plex Mono` (400/500/600). The terminal uses the same face for coherence.
- Body: `Archivo` at 15-16px with generous line-height; long-form lesson copy in `Source Serif 4` for editorial contrast. Use `Source Serif 4` for lesson prose only, with Archivo UI. That gives an "operator's notebook" feel.
- Self-host via `@fontsource-variable/archivo` (or static weights), `@fontsource/ibm-plex-mono`, `@fontsource/source-serif-4` (check package availability; fall back to system stacks if not).
- Numeric data: tabular figures, mono for tables. Headings sentence case; labels uppercase mono 11px with letter-spacing.

**Shape & spacing**
- 4px base spacing scale; page gutters 24/32/40; max width 1440 with 12-column grid.
- Radii: 2px inputs/chips, 4px cards/buttons, 0px for data tables/terminal. Sharp, not pill-shaped.
- Borders: 1px hairlines; selected states use a 2px left rule or inset ring, not a glow.
- Shadows: almost none; a single soft shadow for modals/popovers.

**Components**
Buttons (primary/secondary/ghost/danger), icon buttons, segmented controls, inputs/selects/textareas with validation, checkboxes/switches, badges/status dots, tabs, tables, drawers, modals, toasts, tooltips, popovers, command palette, pagination, progress bars, sparklines, area charts, donut/segmented bars, heatmaps, topology strip, code/yaml viewer, terminal, tour overlay, paywall sheet, empty state, skeleton/loading, error state, alert cards, incident severity chips, KPI stat cards, breadcrumbs, copy buttons.
- Domain components: **log explorer** (query bar, level/stream chips, virtualized rows, expandable structured fields, tail indicator), **health timeline** (probe successes/failures, restarts, OOM markers), **revision diff** (side-by-side manifest diff with image/probe/resource emphasis), **backup coverage matrix** (cluster × data class grid with age/status), **RPO/RTO gauge**, **restore wizard** (preflight → target → typed confirm → progress → verification), **rollback sheet** (revision picker, diff, blast radius), **container state chip** (Running/Waiting/Terminated + reason), **severity chip**, **SLO burn chart**.
- Every component has a docs entry in `design.md` with anatomy, states, keyboard behaviour, and tokens.
- Status vocabulary: Healthy (lime), Degraded (amber), Critical (coral), Info (blue), Neutral (muted). Dot + text, not colour alone.
- Tables: sticky header, 36-40px rows, hover row, selected row, keyboard row focus, sort affordance, column visibility for wide tables? Keep essential columns + horizontal scroll.

**Visualization system**
- **Chart primitives** (all custom SVG, shared tokens): `TimeSeries`, `Sparkline`, `StackedBars`, `Heatmap`, `Donut`, `Gauge`, `Topology`, `Timeline`, `TraceWaterfall`, `LogHistogram`, `RolloutPipeline`, `CoverageMatrix`, `DiffView`, `PodMatrix`.
- **Chart tokens**: plot grid `#26322C` at 1px, axis text `#738077` 10-11px mono, tooltip surface `#1D2723`, threshold dashed, annotation marker 6px diamond. Series palette: signal lime `#C8F169`, ice `#7CC7E8`, amber `#F2B84B`, coral `#FF6F61`, sage `#9BC48A`, steel `#9AA9B2`, clay `#D9936A`. Always pair colour with a label or pattern; no colour-only series.
- **Axes**: unit labels, sensible ticks, zero baseline for counts, latency starts at 0, time axis in UTC with relative labels in the tooltip. No 3D, no dual axes unless explicitly labelled.
- **Panel chrome**: 1px border, 6px header strip, title + unit + range + overflow; no drop shadows; hover reveals actions; focus ring on the panel.
- **Tooltip**: shared crosshair across panels in the same view; shows series name, value, unit, timestamp, and annotation; keyboard focus can step through points.
- **Annotations**: deploy (lime tick), incident (coral bar), restore (ice tick), alert (amber tick); tooltip + click.
- **Legend**: click to toggle; "isolate" on shift-click; table fallback below the chart.
- **Empty/loading/error**: chart skeleton with axes, "No data in this range" with a range hint, retry on error. Never a blank panel.
- **Data-ink ratio**: grid lines subtle, no gradients except a 6% area fill under a line, no drop shadows, no decorative icons in the plot area.
- **Performance**: memoized selectors, Downsample to ≤240 points, virtualize tables, avoid re-rendering the whole dashboard on tick (per-panel subscriptions).

**Motion**
- Live data: 1.2-2s ease transitions on bars/lines; pod status changes fade; no bouncing.
- One purposeful entrance: the dashboard's chart draws on first mount (400ms), then lives.
- Toasts slide in 160ms, auto-dismiss 5s, pause on hover.
- Respect `prefers-reduced-motion`: no drawing, no ticker movement; values update instantly.
- No looping decorative animation. The "live" pulse is a 2px status dot with a slow opacity breathing only when live.

**Page-level composition**
- Command Center: asymmetric 12-col grid; KPI strip full width; left 8 cols traffic chart + event stream; right 4 cols active incidents + error budget + backup posture; cluster pulse row below; container health and rollout strips at the bottom.
- Workloads/Clusters: table-first, toolbar + filter chips, detail as a route (not a modal) for deep-linkability. Workload detail uses a sticky sub-nav (Overview/Health/Revisions/Logs/Metrics/YAML/Config) and keeps the health tab one click away.
- Incident: 7/5 split (narrative/signals left, terminal right on desktop); terminal becomes a full-width drawer on mobile with a sticky "Open terminal" button.
- Observability: left rail of views (Metrics/Logs/Traces/SLOs/Alerts), full-height log explorer when Logs is active; the query bar stays sticky, the table virtualizes, and the detail pane opens on the right.
- Recovery: matrix-first composition (coverage grid), then policies/runs/restore points; restore is a focused wizard, not a modal-on-modal. The "are we recoverable?" verdict is the first thing on the page.
- Terminal: near-full-bleed, 1px frame, status bar below; side rail with context and cheatsheet (collapsible).
- Academy: editorial lesson layout, max 68ch for prose, sticky lab panel on desktop, inline terminal on mobile.
- Landing: bold editorial hero with a real terminal/dashboard sample, not a generic SaaS three-card row. Include a visible "This is a simulation" note and the 100-hour path, not a vague "master Kubernetes" claim.

**Accessibility**
- Skip link, landmarks, logical headings, focus-visible rings (2px signal + offset), focus trap in dialogs, Esc to close, restore focus.
- All icon buttons have aria-labels; charts have data tables / text summaries; terminal has a screen-reader mode; status has text.
- Contrast AA, 44px touch targets, no colour-only meaning, no motion-only meaning.
- Forms: label + hint + inline error + aria-describedby; validate on blur/submit, not on every keystroke.
- Keyboard: ⌘K palette, `g` then `d`/`i`/`c`/`w`/`t`/`a` navigation (when not in an input), `?` shortcuts, `/` focus search, Esc close.

---

## 17. Tech stack & architecture

- **Next.js 16 (App Router) + React 19**, **JavaScript only** (`.js`/`.jsx`; no TypeScript).
- Node 20.9+ (current local Node 26 is fine, but engines should say >=20.9).
- **CSS**: global tokens + CSS Modules for components/pages. No Tailwind, no UI kit. Custom SVG icons. Custom charts.
- **Charts**: custom SVG primitives with shared scales/axes/tooltip/legend/annotation components; no chart library and no default chart theme. Pure selectors + downsampling. Canvas only if a heatmap/topology proves too heavy in SVG.
- **Query parsers**: a safe PromQL-lite parser and a structured log-query parser, both client-side and testable; they validate, autocomplete, and explain errors. They never execute arbitrary code or hit a real Prometheus/Loki.
- **Terminal**: `@xterm/xterm`, `@xterm/addon-fit`; dynamic import, client-only.
- **YAML**: `yaml`.
- **Auth**: custom Google OAuth + HMAC session (no Auth.js dependency, no DB). `jose`? Could use Node `crypto` HMAC; simpler. Cookie parsing via `next/headers`.
- **Payments**: `stripe` server SDK; API route handlers. No Stripe.js needed if using hosted Checkout.
- **Analytics**: `posthog-js`, lazy.
- **State**: React context + `useReducer`; pure engine modules; localStorage persistence.
- **Simulation modules**: `reconcile` (pods/deployments), `metrics` (series + noise), `health` (probes/restarts/exit codes), `logs` (templates, ring buffers, retention), `revisions` (rollout history, diff, rollback), `backups` (policies, runs, checksums, restore preflight/verification), `incidents` (modifiers, checks, evidence), `shell` (parser/commands).
- **No chart library, no animation library, no component library.** Build small, own the design.
- **Deployment**: Node server (Podman on AlmaLinux), `next build` + `next start`; health route; env vars documented. Also works on Vercel-style Node hosts.
- **Ports**: dev on `3014` to avoid sibling apps (3010, 3012, 3000); `npm run dev` script pins it, `npm start` too.
- **Env**: `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_APP_URL`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`, `STRIPE_PRICE_TEAM_MONTHLY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`. All optional for local; demo mode when absent. `.env.example` shipped; never commit secrets.
- **Security headers**: CSP (allow self, PostHog, Google, Stripe as needed), `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, no `unsafe-eval` in production (xterm doesn't need it).
- **Error handling**: `error.js`, `not-found.js`, API validation, toast on failure. No blank screens.
- **Tests**: `node --test` for pure simulation/parser/graders, revision rollback, backup/restore, probe state transitions, and log ring-buffer retention; a route smoke script; manual test matrix in `testcases.md`. `npm run build` is a required gate.
- **Performance**: initial route JS budget ~250KB gzip; xterm and heavy pages lazy; charts pure SVG; log table virtualized; avoid layout shift; fonts self-hosted with `font-display: swap`; no blocking analytics. Log buffers are capped and never serialized in full to localStorage.

### 17.1 Directory shape (planned)

```
app/
  (public)/page.js, pricing/page.js, login/page.js, legal/...
  ops/layout.js, page.js, incidents/..., clusters/..., workloads/..., deploy/..., registry/..., observability/..., recovery/..., terminal/..., academy/..., settings/...
  api/auth/..., api/billing/..., api/health/route.js
components/
  shell/, ui/, charts/ (TimeSeries, Sparkline, StackedBars, Heatmap, Donut, Gauge, Topology, Timeline, TraceWaterfall, LogHistogram, RolloutPipeline, CoverageMatrix, DiffView, Panel), terminal/, incidents/, academy/, deploy/, logs/, recovery/, health/, ...
lib/
  sim/ (seed, engine, actions, metrics, prng, checks)
  sim/revisions.js, sim/health.js, sim/logs.js, sim/backups.js
  viz/ (selectors, scales, ticks, downsample, annotations, palette)
  query/ (promql-lite parser, log query parser, autocomplete)
  shell/ (tokenizer, parser, commands/kubectl, docker, helm, etcdctl, velero, linux, render)
  content/ (modules, lessons, incidents, capstones, assessments)
  auth/, billing/, analytics/, storage/, format/
db/schema.sql
public/
docs at repo root: prompt, prd, technical_design, design, testcases, data_schema, userstories, instructions, features, product_backlog, changelog, todolist, README
```

### 17.2 Scale posture (100+ paying customers now, thousands later)

This build is a local-first simulation, but the commercial seams must not be toy code:

- Stateless Next.js app; session and entitlement are signed cookies, so any instance can serve any request.
- Simulation state is per-browser local storage; production adds Postgres-backed accounts, progress, and entitlements for cross-device continuity. The repo interfaces are designed for that swap.
- Rate-limit auth, checkout, and validation endpoints; body-size limits; no user-supplied shell execution.
- Postgres schema is multi-tenant from day one (`org_id` on tenant data, indexes for dashboard queries, unique constraints for lesson progress and subscriptions).
- Stripe webhooks are idempotent via `stripe_events`; entitlements are derived from subscription status, not a mutable boolean.
- PostHog is consent-aware; no raw terminal input leaves the browser.
- Operational readiness: `/api/health`, structured server logs, error boundaries, a support contact, status page copy, and a documented restore/reset path.
- Cost discipline: no per-user containers until a real-sandbox tier exists; the simulation keeps marginal cost near zero.

---

## 18. Quality bar

- **Visual**: would a staff SRE screenshot this and send it to their team? Does it look like a product, not a tutorial template? Do the dashboards read like Grafana/k9s/Lens/Argo/Loki in their information architecture while still being unmistakably STEVEDORE?
- **Graphical truth**: every chart has units, axes, a range, a tooltip, and a real source. No chartjunk, no fake trends, no unlabeled scores, no chart that is not wired to state.
- **Functional**: every interactive element either works or is absent. Test all of them.
- **Performance**: first load under 3s on a warm local server; interactions under 100ms; no jank in live charts.
- **Resilience**: empty, loading, error, offline/sim-paused, locked, success states designed.
- **Accessibility**: keyboard-only pass through sign-in, nav, incident, terminal, paywall; screen-reader labels; AA contrast; reduced motion.
- **Mobile**: 390px width pass — nav, tables, terminal keyboard bar, incident workspace.
- **Truth**: no fake testimonials, no "trusted by" logos we don't have, no invented funding, no fake metrics presented as real company results. Simulation data is labelled as synthetic where appropriate.
- **Copy**: read every string aloud. If it sounds like a press release, rewrite it.

---

## 19. Docs to deliver

All at repo root, written before/during the build, not as an afterthought:

| File | Contents |
|---|---|
| `prompt.md` | This brief, versioned, with the approval decision recorded |
| `prd.md` | Problem, users, JTBD, scope, requirements, pricing, metrics, risks, launch plan |
| `technical_design.md` | Architecture, state model, shell, **chart selectors/downsampling/query parsers**, auth, billing, analytics, persistence, deployment, trade-offs, ADRs |
| `design.md` | Brand, voice, tokens, typography, components, **visualization system (18+ chart types, panel chrome, live data, annotations, chart tokens)**, motion, page specs, responsive, a11y |
| `testcases.md` | Test strategy, IDs, preconditions, steps, expected, automation/manual, P0/P1; includes chart/visual states, live/pause/range, annotations, tooltip/table parity, and responsive dashboard checks |
| `data_schema.md` | ERD, tables, columns, types, constraints, indexes, RLS/multi-tenancy, migration path |
| `userstories.md` | Personas, epics, stories with acceptance criteria, Given/When/Then |
| `instructions.md` | Setup, env, scripts, Google/Stripe/PostHog config, demo accounts, deploy to Podman, troubleshooting |
| `todolist.md` | Every step taken, timestamped, with status; updated during the build |
| `changelog.md` | Keep-a-Changelog format; versions and dates |
| `features.md` | Feature inventory with status (shipped/partial/planned) and where to find it |
| `product_backlog.md` | Now/Next/Later, acceptance criteria, estimates, dependencies, risks |
| `README.md` | Human-facing overview, screenshots, quick start, docs index |
| `research.md` | Competitive research, sources, implications (citations) |
| `decisions.md` | ADR log with context/decision/consequences |
| `security.md` | Threat model, controls, secrets, OAuth, Stripe, XSS/terminal safety, checklist |
| `curriculum.md` | The 100-hour map: 12 modules, 72 lessons, 20 incidents, 3 capstones, assessments, prerequisites, learning outcomes, free/pro split |
| `runbooks.md` | Incident runbooks and DR procedures used in the app, with diagnostic commands, verification, and rollback/restore steps |

---

## 20. Build sequence

1. **Phase 0 — Research & brief** (this doc; waiting for approval).
2. **Phase 1 — Docs**: write the full doc set; include schema SQL and test plan.
3. **Phase 2 — Foundation**: scaffold Next.js 16 JS, fonts, tokens, base UI, app shell, auth/demo session, route guards.
4. **Phase 3 — Simulation**: PRNG, seed world, reducer, actions, metrics, container health/probes, revision history, log ring buffers, backup/restore points, persistence, tests.
5. **Phase 4 — Terminal**: xterm shell, parser, kubectl/docker/helm/etcdctl/velero/stern commands, virtual FS, completion, streams, tests.
6. **Phase 4.5 — Visualization foundation**: chart primitives (time series, bars, sparkline, donut, heatmap, gauge, timeline, topology, waterfall, coverage matrix), scales/axes/tooltip/legend/annotation, panel chrome, chart selectors + downsampling tests, then the Command Center NOC layout.
7. **Phase 5 — Console pages**: Command Center, Clusters, Workloads (health/revisions/logs), Registry, Deploy (rollback), Observability (logs/metrics/traces/SLOs), Recovery.
8. **Phase 6 — Content engine**: 12 modules / 72 lessons / 20 incidents / 3 capstones / 2 assessments; embedded terminal, checks, gating, debriefs, progress, spaced review.
9. **Phase 7 — Monetization & polish**: Stripe/demo billing, paywall, analytics, tour, settings, landing/pricing, legal.
10. **Phase 8 — QA**: responsive, a11y, empty/error states, performance, cross-browser, full test pass; docs/changelog/todolist final.
11. **Phase 9 — Ship**: `npm run build`, `npm run start`, smoke all routes, screenshot walkthrough, final report.

**Content build order (so the app is testable early):** Module 1 + incidents 1-2 → terminal/health/revision engine → Modules 2-4 → incidents 3-8 → logs/observability → Modules 5-8 → incidents 9-12 → Deploy/rollback → Module 9 → incidents 13-16 → Recovery → Modules 10-11 → incidents 17-19 → Module 12 + capstones + assessments + incident 20. If time gets tight, I will flag the gap early with a concrete list rather than ship filler or silently shrink the claim. The default is 72 authored lessons; quality is not negotiable.

---

## 21. Definition of done

- `npm install && npm run dev` starts on `http://localhost:3014` with no database, no API keys, no external services.
- Fresh demo sign-in works; Google path is wired and documented but not required.
- All 10 tabs + settings + landing + pricing + login render without errors, at 1440/1024/768/390.
- The simulation ticks, persists, resets, pauses; dashboards, terminal, logs, health, revisions, and backups stay consistent.
- **18+ graphical elements** exist and are state-driven: time series, stacked bars, sparklines, donut/segmented bars, heatmaps, gauges, topology graph, node/pod matrix, incident/health timelines, rollout pipeline, revision diff, log histogram, trace waterfall, coverage matrix, region map/grid, KPI cards, status bar. No decorative or hard-coded chart.
- Every chart has a **global/per-view time range**, live/pause, hover crosshair + tooltip, legend toggle where relevant, annotation markers, keyboard-accessible data table fallback, and designed empty/loading/error states.
- The Command Center reads as a real NOC dashboard: asymmetric grid, panel chrome, active incident rail, live events, backup/health signals, and a truthful status bar. It does not look like a generic AI-generated SaaS dashboard.
- Charts are tested at 1440/1024/768/390, resize without overflow, and respect reduced motion. Pure chart selectors have unit tests (series, topology, coverage, health timeline, downsampling).
- **12 modules / 72 lessons / 20 incidents / 3 capstones / 2 assessments** exist; the 100-hour map is accurate; free/pro gating works end-to-end; paid content is server-gated.
- Terminal supports the documented command set, with completion/history/watch/logs streaming/previous logs/rollback/backup/restore; no host execution.
- Deploy flow actually creates pods across regions; pause, promote, abort, rollback, revision diff, and verification work.
- Container health shows real probe/restart/exit-code state; logs include previous-container logs; a log-based alert can fire and be acknowledged.
- Recovery can create a backup, verify it, restore a namespace, and show RPO/RTO evidence; a failed backup is visible and explainable.
- Stripe path works in test mode when keys are present; demo activation works without keys; no fake card form.
- PostHog no-ops without a key; tracks the documented events with consent.
- Tour, command palette, toasts, validation, empty/loading/error states, keyboard nav, reduced motion, mobile terminal.
- `npm run build` passes; `npm test` passes; no console errors in the core flows.
- All docs complete, current, and honest about what is simulated vs real.
- `todolist.md` reflects the actual build; `changelog.md` has the launch entry; `features.md` is accurate.

---

## 22. Non-goals (explicitly out of scope for this build)

- Real Docker/Kubernetes execution on the host or a remote cluster.
- Real etcd/PVC backup and restore against actual infrastructure; Recovery is a faithful simulation with real preflight/verification semantics.
- Real high-volume log/metric/trace storage in Postgres; production telemetry uses Loki/Prometheus/Tempo or equivalent.
- Real multi-user collaboration, team dashboards, SSO/SAML, SCIM.
- A real Postgres dependency in local dev (schema + seams only).
- Native mobile apps.
- AI chat tutor (could be a later paid feature; not launch).
- Certification exam simulation with proctoring.
- Actual payment capture without configured Stripe keys.
- Email/password auth, magic links, social providers other than Google.
- Kubernetes operators, CRDs, service mesh deep-dives, Terraform (possible backlog).
- Fake customer logos/testimonials.

---

## 23. Decision record

Founder selected the recommended option on all six decisions on 2026-12-02:

| # | Decision | Locked choice |
|---|---|---|
| 1 | Brand | **STEVEDORE** — "The container ops simulator." |
| 2 | Terminal | **Simulated cluster state machine**; no host execution. Executor seam documented for a future real-sandbox tier. |
| 3 | Auth & billing | **Demo-first**; real Google OAuth and Stripe Checkout activate through env keys. No fake card forms. |
| 4 | Content depth | **12 modules / 72 lessons-labs / 20 incidents / 3 capstones / 2 assessments** at launch, **≈100 focused hours**. |
| 5 | Visual | **Dark industrial "night shift" default + warm "blueprint" light theme**; Archivo + IBM Plex Mono + Source Serif 4. |
| 6 | Free tier | **Module 1 free (6 lessons) + 2 incidents**; Pro **$24/mo or $199/yr**; Team $99/mo for 5 seats. |

**Scope expansion (2026-12-02):** founder requested first-class **logs, rollbacks, backups, container health** and a **100-hour** path. The content count increased from 8/40/10 to 12/72/20, with 3 capstones and 2 practical assessments, and a new **Recovery** tab. The time budget is explicit in §11: 54 h lessons + 25 h incidents + 12 h capstones + 4 h assessments + 4 h review + 1 h onboarding = 100 h.

**Graphical expansion (2026-12-02):** founder required a real dashboard/tooling feel. §3.2 now mandates 18+ state-driven visual types, Grafana/Prometheus/k9s/Lens/Argo/Loki/Jaeger/Velero/PagerDuty idioms, live/pause + global range, chart annotations, crosshair/tooltips, topology, log histogram, trace waterfall, coverage matrix, and explicit chart craft rules. The Command Center must read as a NOC wall, not a generic SaaS dashboard.

These are now build requirements, not options. Any change is a scope decision that should be recorded in `decisions.md` and `changelog.md`.

**Approval:** granted. The build followed this brief; live Google/Stripe/PostHog credentials were not available, so those paths are wired and documented as such.

---

## 24. Voice samples (so you can judge the tone before I write 72 lessons)

**Incident brief**
> SEV2 · prod-use1 · checkout-api
> **The checkout API is returning 502s for about 18% of requests.**
> The payment team says it started right after the 14:02 deploy. The deploy says it succeeded. One of them is lying.
> You have the terminal. The error budget has 41 minutes left. Go.

**Hint 1**
> A 502 usually means the proxy couldn't reach a healthy backend. Before you touch the deployment, check whether the Service actually has endpoints.

**Empty state**
> No incidents. The platform is quiet. Statistically, this is when someone pushes to main without reading the diff.

**Paywall**
> You've hit the edge of the free dock.
> The next 66 labs, 18 incidents, the multi-region deploy console, the log explorer, and the recovery lab are on Pro. $24/month, cancel whenever. No "growth hack" countdown, promise.

**Success debrief**
> Root cause: the readiness probe pointed at `/healthz`, but the app serves `/health`. Kubernetes did exactly what you told it to do. That's the recurring theme.
> You fixed it with one patch. Next time, check the probe before you blame the image.

**Recovery empty state**
> No restore points. A backup you've never restored is a rumour. Pick a policy, run it once, then restore it into staging and prove the checksum.

**Rollback confirmation**
> You're about to roll `checkout-api` back from revision 14 to 12 in three regions. That's 36 pods replaced. The canary is already failing, so this is the right move. Type `checkout-api` to confirm.

---

## 25. Approval

The product decisions and the 100-hour scope expansion are locked (see §23) and the build is complete in local/demo mode. The verification evidence is in `todolist.md`, `features.md`, and `changelog.md`.

1. I write the doc set in §19 (including the Postgres DDL, 100-hour curriculum map, runbooks, test plan, and design system).
2. I build in the sequence in §20.
3. I keep `todolist.md` and `changelog.md` live during the build.

For the next iteration, use the open items in `product_backlog.md` and the known limitations in `todolist.md`.
