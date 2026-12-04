# STEVEDORE — User Stories

**Version:** 1.1.0 · 2026-12-02
**Format:** Given / When / Then. Every story has an ID, persona, priority, and epic.
**Priority:** P0 = launch blocker, P1 = launch quality, P2 = post-launch.


---

## 0. User journeys (the short version)

### Journey A — Maya, first platform job

1. Lands on the page, sees the terminal, understands this is an operator sim, starts free.
2. Clocks in, reads the handoff, chooses *New to K8s*, takes the tour.
3. Opens Incident 01, reads the previous-container log, runs `kubectl set env`, watches checks go
   green, resolves, reads the debrief.
4. Completes Module 1 in the Academy, sees readiness move, hits the Pro outline on Module 2.
5. Upgrades with Stripe (or demo), runs the deploy/rollback lab, then the Recovery drill.

### Journey B — Sam, platform engineer

1. Skips the handoff tour, goes straight to Command Center, checks SLO burn and backup posture.
2. Opens Incident 10, pauses/aborts a canary, reads the revision diff, verifies the rollback.
3. Uses the log explorer's `--previous` toggle and saved search; creates a log alert.
4. Runs a multi-region rollout with a bad tag, hits the failure, writes the postmortem.
5. Uses Recovery to restore a namespace and measures RPO/RTO.

### Journey C — Priya, career switcher

1. Starts free, reads Module 1's "container is not a VM" artifact, runs the Docker lab.
2. Fumbles the terminal, uses Tab, reads the hint ladder, completes the quiz.
3. Gets blocked at Module 2, sees exactly what Pro unlocks, decides with the pricing page.
4. Follows the 72-lab path over several weeks; returns to the drill deck for spaced review.

---

## 1. Personas

| ID | Persona | Context |
|---|---|---|
| P1 | **Maya Chen**, SRE II | Three years backend, first platform job, afraid of the pager, learns by doing |
| P2 | **Sam Rivera**, Platform Engineer | Builds internal platforms, weak on recovery/multi-region, wants proof of judgment |
| P3 | **Priya Nair**, career switcher | Ex-support, completed a Docker course, price-sensitive, needs context |
| P4 | **Dev Okonkwo**, backend developer | Ships services, owns no infra, wants to debug his own pods |
| P5 | **Elena Vasquez**, engineering manager | Evaluates Team plan for five on-call engineers, cares about consistency |

## 2. Epics

| Epic | Name | Personas | Priority | Tabs |
|---|---|---|---|---|
| E1 | Enter and orient | P1–P4 | P0 | landing, login, tour, shell |
| E2 | See the platform | P1, P2 | P0 | Command Center, Clusters |
| E3 | Work incidents | P1, P2 | P0 | Incidents |
| E4 | Operate workloads and health | P1, P4 | P0 | Workloads |
| E5 | Ship and reverse a release | P2 | P0 | Deploy, Workloads/Revisions |
| E6 | Investigate with logs, metrics, traces | P1, P2 | P0 | Observability |
| E7 | Recover from the worst day | P2 | P0 | Recovery |
| E8 | Learn by doing | P1–P4 | P0 | Academy |
| E9 | Pay without friction | P3, P5 | P0 | Pricing, billing, paywall |
| E10 | Trust the product | all | P1 | everywhere |

## 3. E1 — Enter and orient

**US-101 · Land on an honest product page · P3 · P0**
Given I have never heard of STEVEDORE, when I open `/`, then I see what it is, that it is a
simulation, the 100-hour path (12 modules / 72 labs / 20 incidents), and a real console preview —
not a vague "master Kubernetes" claim.

**US-102 · Sign in without a password · P1 · P0**
Given I am on `/login`, when I choose "Use demo identity" as Maya Chen, then I get a signed HttpOnly
session, land on `/ops`, and see my name and Free plan; no email, password, or card is requested.

**US-103 · Sign in with Google · P1 · P1**
Given Google credentials are configured, when I complete OAuth, then the token exchange happens
server-side with state + PKCE, I get a 7-day session, and a cancelled consent returns me to login
with a human error and no partial session.

**US-104 · Know what is on fire · P1 · P0**
Given it is my first shift, when onboarding opens, then I get a handoff with who I am, what is
broken, what "good" looks like, and a guided tour I can skip and replay.

**US-105 · Navigate like an operator · P1 · P0**
Given I am in the console, when I press ⌘K, then the palette searches routes, actions, resources,
and lessons; when I press Esc, focus returns where it was.

## 4. E2 — See the platform

**US-201 · Read the shift at a glance · P1 · P0**
Given the simulation is running, when I open Command Center, then I see availability, error budget,
ready pods, p99, nodes ready, rollouts, backup coverage, and restart rate, each with a sparkline and
a truthful comparison window — all changing on the 3s tick.

**US-202 · Change the time window · P1 · P0**
Given I am looking at any dashboard, when I select 15m/1h/6h/24h/7d, then every panel re-queries the
same state, the x-axis and step change, and no panel keeps stale data.

**US-203 · Pause the world · P2 · P0**
Given live data is running, when I press Pause, then every panel freezes and says "paused", and
resuming continues the same simulated clock without a backlog burst.

**US-204 · Find the sick node · P1 · P0**
Given a node is under pressure, when I open Clusters, then the node/pod matrix shows pressure, the
node drawer shows conditions, kubelet health, top pods, and eviction history, and I can cordon or
drain with an eviction preview and PDB check.

**US-205 · Trust a number · P1 · P0**
Given I hover any chart, when the tooltip opens, then I see series, value, unit, UTC and relative
timestamp, and any annotation; a data-table fallback shows the same values.

## 5. E3 — Work incidents

**US-301 · Pick up the pager · P1 · P0**
Given an incident is firing, when I open it, then I see severity, service, region, age, owner, the
sitrep, blast radius, and a timeline — and I can acknowledge it.

**US-302 · Investigate without guessing · P1 · P0**
Given a CrashLoopBackOff incident, when I inspect signals, then I can read current and previous logs,
probe results, health timeline, revision history, and backup age, each deep-linking to its tab.

**US-303 · Get unstuck without being handed the answer · P3 · P0**
Given I am stuck, when I open hints, then I get a three-step ladder (nudge → strategy → concrete)
and the answer is not revealed automatically.

**US-304 · Prove it is fixed · P1 · P0**
Given I believe I fixed the incident, when I press Re-check, then 3–6 checks run against simulation
state and show pass/fail with observed values; Resolve stays disabled with a reason until all pass.

**US-305 · Learn from the debrief · P2 · P0**
Given I resolved an incident, when the resolution modal opens, then it names the root cause, what I
changed, what to watch, gives XP, and offers an editable postmortem draft.

**US-306 · Make it worse and recover · P2 · P1**
Given I roll back to the wrong revision, when checks run, then the system tells me the wrong revision
is active with evidence, and I can still recover without resetting the sim.

## 6. E4 — Operate workloads and health

**US-401 · Find a workload fast · P1 · P0**
Given I know the service but not the namespace, when I use the Workloads toolbar, then I can filter
by cluster, namespace, kind, status, and search, and open a detail route I can share.

**US-402 · Diagnose container health from evidence · P1 · P0**
Given a pod restarts, when I open the Health tab, then I see probe bands, restart reasons, last exit
code, OOM history, state transitions, and a "what changed" strip.

**US-403 · Make a safe change · P2 · P0**
Given I need more replicas, when I scale from 3 to 5, then the input validates 0–50, pods appear on
the next ticks, events are emitted, and the dashboard reflects it.

**US-404 · Read the manifest · P4 · P0**
Given I am on a workload, when I open YAML/Config, then I see env, ConfigMaps, redacted Secrets,
volumes, probes, resources, and HPA from the model — not a static example.

**US-405 · Read logs in context · P4 · P0**
Given I am on a workload, when I open Logs, then I can filter level/stream, search, tail, view
previous-container logs, download, and jump to the full explorer.

## 7. E5 — Ship and reverse a release

**US-501 · Ship with a preflight · P2 · P0**
Given I want to deploy a new tag, when I start a rollout, then I choose strategy/regions/canary,
see preflight (scan, backup age, PDB, capacity), get a pod-count preview, and confirm.

**US-502 · Watch the rollout · P2 · P0**
Given a canary is running, when I open Deploy, then progress, revision chips, region health, and pod
counts update — and a known-bad image visibly fails and pauses.

**US-503 · Stop the bleeding · P1 · P0**
Given a canary is failing, when I abort or roll back, then I see the blast radius and typed
confirmation, in-flight pods are handled per strategy, and the previous revision serves traffic.

**US-504 · Verify the rollback · P1 · P0**
Given I rolled back, when I inspect revisions, then a new revision points at the old template,
history is intact, pods are ready, 5xx recovered, and an audit entry + verification check exist.

**US-505 · Know when not to roll back · P2 · P1**
Given a revision includes a schema migration, when I open the rollback sheet, then it warns that a
code rollback will not reverse the data change, and requires explicit acknowledgement.

## 8. E6 — Investigate with logs, metrics, traces

**US-601 · Query logs like an operator · P1 · P0**
Given I have a pod and a symptom, when I open Logs, then I can filter source/level/stream/time, use
structured search, live tail, pause, expand fields, and see trace/request IDs.

**US-602 · Use previous logs in a crash loop · P1 · P0**
Given a container has restarted, when I toggle "Previous container", then I see the crashed
container's last lines, not the current one's, and the UI says which container.

**US-603 · Save a search and alert on it · P2 · P0**
Given a query finds a real failure signature, when I save it and create an alert rule, then the rule
fires once per window, appears in Alerts, can be acknowledged, and links to the incident.

**US-604 · Follow a trace from a log line · P2 · P1**
Given a log line has a trace ID, when I click it, then the trace waterfall opens with spans, service
colours, durations, and the critical path.

**US-605 · Query metrics safely · P1 · P0**
Given I am on Metrics, when I type `rate(http_requests_total{service="checkout-api"}[5m])`, then I
get autocomplete, parse errors with position, instant/range results, and no arbitrary execution.

**US-606 · Understand cost · P3 · P1**
Given I am on Logs, when I open the retention banner, then I see retention days, GB/day, and % of
ingest budget, and can explain why dropping lines saves money.

## 9. E7 — Recover from the worst day

**US-701 · Answer "are we recoverable?" · P2 · P0**
Given I open Recovery, when the page loads, then the first thing is a verdict with RPO/RTO targets,
next backups, last verified restore, and warnings (e.g. a 26h-old snapshot).

**US-702 · See coverage honestly · P2 · P0**
Given backups exist, when I view the coverage matrix, then each cluster × data class shows status,
last success, age, retention, encryption, and immutability; clicking opens the policy or run.

**US-703 · Run and verify a backup · P2 · P0**
Given a policy exists, when I run it now, then it goes running → verifying → succeeded with size,
duration, checksum, and audit entry; a forced failure shows a human reason and a log link.

**US-704 · Restore without pretending it is easy · P2 · P0**
Given a verified restore point, when I restore it, then I get preflight, typed confirmation,
progress, and verification (object counts, checksums, pod readiness, smoke check); partial success
is marked partial.

**US-705 · Prove the drill · P2 · P1**
Given I run a DR drill, when I finish, then I see timer, checklist, RPO/RTO actuals, score, and a
debrief, and the results land in restore history/audit.

## 10. E8 — Learn by doing

**US-801 · See the whole path · P3 · P0**
Given I am new, when I open Academy, then I see 12 modules, 72 lessons, 20 incidents, 3 capstones,
2 assessments, time estimates, difficulty, and which are free.

**US-802 · Do a lesson, not a quiz · P3 · P0**
Given I open a lesson, when I read and run the lab, then there is a real artifact, at least one
command, a judgment call, a measurable check, and a debrief that connects to the next lesson.

**US-803 · Pass or get a real reason · P3 · P0**
Given I press Check work, when a check fails, then it names the observed value and cause ("2/3 pods
ready; one Pending because requests exceed allocatable CPU"), never just "incorrect".

**US-804 · Use the free tier meaningfully · P3 · P0**
Given I am on Free, when I finish Module 1 and two incidents, then I have real terminal access to
staging and read-only prod views, and the next locked page shows an outline, not a blank wall.

**US-805 · Practice on a schedule · P2 · P1**
Given I completed modules, when a spaced-review drill is due, then I see why it is due, do a
10–15 minute command/decision drill, and the next due date is scheduled.

**US-806 · Take a practical assessment · P2 · P1**
Given I finished the path, when I start an assessment, then it is a 2-hour practical on a clean
simulated cluster with a rubric — no multiple-choice-only exam.

## 11. E9 — Pay without friction

**US-901 · See exactly what unlocks · P3 · P0**
Given I hit a paid lesson, when the paywall appears, then it names the locked content and price
($24/mo or $199/yr), cancels clearly, and shows no fake countdown.

**US-902 · Check out with Stripe · P3 · P1**
Given Stripe is configured, when I upgrade, then I use hosted Checkout, the success page verifies the
session server-side, and my Pro badge appears; no card form is rendered by us.

**US-903 · Activate the demo honestly · P3 · P0**
Given Stripe is not configured, when I choose demo activation, then the UI says "demo activation",
sets a signed entitlement, and never implies a real charge occurred.

**US-904 · Manage the plan · P3 · P1**
Given I am Pro, when I open Settings → Plan, then I see renewal, a portal link when configured (or an
honest demo manager), and a confirmation that downgrade applies at period end.

**US-905 · Buy for the team · P5 · P1**
Given I am an EM, when I open Pricing, then Team is $99/mo for 5 seats with shared billing; no fake
team dashboard is shown if seat management is not built.

## 12. E10 — Trust the product

**US-1001 · Use it on a phone · P4 · P0**
Given a 390px screen, when I open the console, then bottom nav, compact range control, tables, and a
terminal with a key bar work without horizontal page scroll.

**US-1002 · Use it with a keyboard or screen reader · P1 · P0**
Given I cannot use a mouse, when I sign in, navigate, work an incident, use the terminal, and hit a
paywall, then everything is reachable, focus is visible, dialogs trap/restore, and charts have text
alternatives.

**US-1003 · Reduced motion · P1 · P1**
Given I prefer reduced motion, when I load the dashboard, then charts do not draw/ease and values
update instantly; no looping decorative animation runs.

**US-1004 · Reset safely · P2 · P0**
Given I want a clean sim, when I reset simulation, then progress, backups, restore points, and
history are cleared after a two-step confirm, and my auth session is untouched.

**US-1005 · Know what is simulated · all · P0**
Given I am anywhere that matters, when I look at the status bar, terminal banner, or recovery copy,
then it says "simulated cluster" and never implies a real production environment.

**US-1006 · No dead controls · all · P0**
Given any button is visible, when I click it, then it performs the action it names or is absent;
there is no "coming soon" affordance at launch.

## 13. Out of scope (do not write stories for launch)

Real cluster execution, real backup infra, real multi-user collaboration/SSO, team dashboards,
native mobile apps, AI tutor, proctored exams, non-Google auth, and email notifications. These are
backlog items in [`product_backlog.md`](product_backlog.md), not launch stories.
