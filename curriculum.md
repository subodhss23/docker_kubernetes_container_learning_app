# STEVEDORE — The 100-Hour Curriculum

**Version:** 1.0.0 · 2026-12-02
**Promise:** 100 focused hours of operating, not watching. 12 modules, 72 lessons/labs, 20
incidents, 3 capstones, 2 practical assessments, 4 spaced-review drills.
**Status:** content authored during the build (Phase 6). Counts and structure are locked; nothing
here is claimed as shipped until QA passes.

---

## 1. Prerequisites

- You can `cd`, `ls`, `cat`, `grep`, read a stack trace, and use a terminal without fear.
- You roughly know what an image and a container are. You do not need Kubernetes vocabulary; it is
  taught in context.
- A modern browser. No local Docker, Kubernetes, cloud account, or database required.
- 100 hours is the honest estimate. The path is not "Kubernetes in a weekend," and we will not
  pretend it is.

## 2. Time math — exactly 100 hours

| Block | Count | Avg time | Total |
|---|---:|---:|---:|
| Lessons/labs | 72 | 45 min | 54 h |
| Incidents | 20 | 75 min | 25 h |
| Capstones | 3 | 4 h | 12 h |
| Practical assessments | 2 | 2 h | 4 h |
| Spaced-review drills | 4 | 1 h | 4 h |
| Onboarding + setup | 1 | 1 h | 1 h |
| **Total** | | | **100 h** |

Per module: 6 lessons, average 45 min each, **4.5 h per module** (12 × 4.5 = 54 h). Individual
lessons range from 20-minute concept reads to 90-minute deep labs; the average is deliberate, not a
promise that every lesson is 45 minutes. Container/orchestration content is ≈70% of the path;
infrastructure, recovery, and operations ≈30%.

## 3. Modules and all 72 lessons

Module markers: **[FREE]** = available on Apprentice. Everything else is Operator (Pro).

### Module 1 — Container Fundamentals **[FREE]** · 6 lessons · 4.5 h
1. What a container actually is (namespaces, cgroups, not a tiny VM).
2. Images, layers, tags, digests: the inventory problem.
3. Your first Dockerfile: build, run, inspect.
4. Ports, env, volumes: making a container useful.
5. Container lifecycle, exit codes, restart policies, and logs.
6. Debugging a container that dies immediately (logs, inspect, exec).

### Module 2 — Images, Builds & Registries · 6 lessons · 4.5 h
1. Multi-stage builds and smaller images.
2. Layer caching, build context, and reproducible builds.
3. Registry mechanics: pull, tag, push, digest, retention.
4. Image scanning, CVEs, SBOM, and provenance.
5. Immutable tags and promotion pipelines.
6. Lab: ship a bad image and trace it back through the registry.

### Module 3 — Container Networking · 6 lessons · 4.5 h
1. Network namespaces, veth, bridge, and port mapping.
2. Container DNS and service discovery.
3. Overlay networks and the CNI mental model.
4. Egress, ingress, NAT, and load balancing.
5. Network debugging: curl, dig, ss, and packet capture (simulated).
6. Lab: a service that cannot reach its dependency.

### Module 4 — Container Storage & State · 6 lessons · 4.5 h
1. Writable layers and ephemeral storage.
2. Volumes, bind mounts, tmpfs.
3. Stateful workloads and stable identity.
4. PVs, PVCs, StorageClasses, and access modes.
5. Snapshots, cloning, and application-consistent backup hooks.
6. Lab: a stateful service loses data; find out why, then restore it.

### Module 5 — Kubernetes Foundations · 6 lessons · 4.5 h
1. API object model, desired state, and reconciliation.
2. Pods, ReplicaSets, Deployments: the ownership chain.
3. Your first manifest: apply, diff, validate, delete.
4. Namespaces, labels, selectors, annotations.
5. Services and cluster DNS.
6. Reading events, conditions, and status like a detective.

### Module 6 — Scheduling, Resources & Node Health · 6 lessons · 4.5 h
1. Requests, limits, and QoS classes.
2. Pending pods: capacity, affinity, taints, tolerations.
3. Node pressure, eviction, kubelet, and NotReady.
4. Quotas, LimitRanges, and PodDisruptionBudgets.
5. Capacity planning, headroom, and bin-packing.
6. Lab: drain a node without breaking the service.

### Module 7 — Configuration, Secrets & Container Health · 6 lessons · 4.5 h
1. ConfigMaps, Secrets, and the env-from-file trap.
2. Liveness, readiness, and startup probes.
3. Container states, exit codes, restart loops, and health forensics.
4. OOMKilled, memory limits, and graceful degradation.
5. Graceful shutdown, preStop, and terminationGracePeriod.
6. Lab: fix a probe that is killing a healthy app.

### Module 8 — Services, Ingress & Network Policy · 6 lessons · 4.5 h
1. ClusterIP, NodePort, LoadBalancer.
2. Ingress, TLS, routing, and certificate expiry.
3. CoreDNS and service discovery failures.
4. NetworkPolicy: default deny without breaking DNS.
5. Traffic shifting, mTLS, and service-mesh concepts.
6. Lab: 502s from a selector/endpoint mismatch.

### Module 9 — Rollouts, Rollbacks & Release Engineering · 6 lessons · 4.5 h
1. Rolling updates, maxSurge, maxUnavailable.
2. Revisions, change cause, history, and diff.
3. Rollback semantics and how to verify a rollback actually worked.
4. Canary, blue-green, and progressive delivery.
5. Failed-rollout forensics, pause/abort, and change freezes.
6. Lab: roll back a bad release across three regions.

### Module 10 — Observability: Logs, Metrics, Traces & SLOs · 6 lessons · 4.5 h
1. The four signals: logs, metrics, events, traces.
2. Structured logging, log pipelines, retention, and cost.
3. Log search, previous logs, correlation IDs, and saved queries.
4. RED/USE metrics and dashboards that answer questions.
5. SLOs, error budgets, and burn rates.
6. Alerting, paging, triage, and log-based alerts.

### Module 11 — Backup, Restore & Disaster Recovery · 6 lessons · 4.5 h
1. What to back up: etcd, PVCs, registry, config, secrets.
2. Backup schedules, retention, immutability, and encryption.
3. etcd snapshots and control-plane recovery.
4. Volume snapshots and application-consistent backups.
5. Restore drills, RPO/RTO, and verification.
6. Lab: restore a namespace and prove integrity.

### Module 12 — Enterprise Multi-Tenancy, Security & Operations · 6 lessons · 4.5 h
1. Namespaces as tenancy boundaries (and where they leak).
2. RBAC, service accounts, and least privilege.
3. Supply chain, admission control, and policy.
4. Multi-region architecture, failover, latency, and blast radius.
5. Runbooks, postmortems, change management, and on-call.
6. Capstone prep: operate a full platform shift.

## 4. The 20 incidents

Each is a stateful scenario on the same simulated platform: evidence, 3–6 checks, a debrief, XP.
"Focus" names the first-class system exercised. Free incidents are marked.

| # | Incident | Cluster / scope | Focus | Access |
|---:|---|---|---|---|
| 1 | The One-Pod Fire | staging | logs, health, CrashLoopBackOff | **Free** |
| 2 | Image Not Found | prod-use1 | registry, events, ImagePullBackOff | **Free** |
| 3 | Pending in the Parking Lot | prod-euw1 | scheduling, requests vs capacity | Pro |
| 4 | The Silent Service | prod-use1 | networking, selector/endpoints, 502 | Pro |
| 5 | OOM at the Gate | prod-apse1 | health, memory limits, OOMKilled | Pro |
| 6 | The Stuck Rollout | prod-use1 | probes, rollout pause, rollback | Pro |
| 7 | DNS Is Always Guilty | staging | NetworkPolicy, CoreDNS, logs | Pro |
| 8 | Disk Pressure | prod-euw1 | node pressure, eviction, cordon/drain | Pro |
| 9 | The HPA That Couldn't | prod-use1 | scaling, missing requests | Pro |
| 10 | Canary Gone Wrong | all prod regions | rollback, orchestration, blast radius | Pro |
| 11 | Log Pipeline Backpressure | prod-use1 | logs, observability, dropped lines | Pro |
| 12 | The Rollback That Wasn't | prod-euw1 | revisions, wrong rollback target | Pro |
| 13 | Backup Window Missed | all prod | backups, failing CronJob, alerts | Pro |
| 14 | The Restore Drill | staging | PVC snapshot restore, data integrity | Pro |
| 15 | etcd Quorum Loss | prod-use1 | control plane, etcd snapshot recovery | Pro |
| 16 | Certificate Expiry | edge-gru | TLS, ingress 502, security | Pro |
| 17 | Noisy Neighbor | prod-apse1 | quotas, limits, multi-tenancy | Pro |
| 18 | Critical CVE in the Base Image | registry | supply chain, admission, rollout | Pro |
| 19 | Node NotReady | prod-use1 | infra, drain, PDB, reschedule | Pro |
| 20 | Multi-Region Failover | capstone incident | failover, rollback, restore, proof | Pro |

Five incidents are explicitly backup/restore or rollback-focused (#10, #12, #13, #14, #15), and the
four first-class systems (logs, rollbacks, backups, container health) appear in at least four
modules, eight incidents, and all three capstones.

## 5. Capstones

**CAP-01 — First Ship (4 h).** Containerize a service, push it, deploy to staging, wire health checks
and logs, then roll back a bad revision on purpose and verify the rollback. 5–8 checks, artifact:
deployed revision history + verification evidence.

**CAP-02 — Release Week (4 h).** Run a multi-region canary, hit a bad image, pause/abort, roll back,
handle the incident, write the postmortem, and review the SLO damage. 6–8 checks, artifact:
postmortem + revision diff + SLO impact.

**CAP-03 — Disaster Day (4 h).** Restore a namespace from a volume snapshot, recover the control
plane from an etcd snapshot, fail over a region, and prove RPO/RTO with evidence. 6–8 checks,
artifact: DR report with checksums and timing.

Capstones are long-form shifts, not quizzes. Each requires a written debrief a senior would accept.

## 6. Practical assessments

| ID | Assessment | Time | Covers |
|---|---|---:|---|
| ASM-01 | Container Operations Practical | 2 h | build, inspect, run, debug, network, health, logs |
| ASM-02 | Platform Operations Practical | 2 h | scheduling, rollouts, rollback, observability, backup/restore, incident response |

Both run on a clean simulated cluster with a time box and a scored rubric. No multiple-choice-only
assessment. 400 XP each; completion requires a passing rubric, not attendance.

## 7. Spaced review — 4 drills × 1 h

| Drill | Pulled from | Focus |
|---|---|---|
| DR-01 Command Recall | Modules 1, 3, 5, 8 | build/run/inspect/network command muscle memory |
| DR-02 Failure Triage | Modules 6, 7, 9 | symptom → hypothesis → evidence under time |
| DR-03 Log Reading | Modules 2, 10, 11 | previous logs, correlation IDs, dropped lines |
| DR-04 Rollback & Restore Decisions | Modules 9, 11, 12 | when to roll back, when not to, restore preflight |

Due dates are transparent ("due because you completed Module 9 six days ago"). No dark-pattern
streak pressure; missing a drill does not delete progress.

## 8. Free vs Pro split

| | Apprentice (Free) | Operator (Pro) |
|---|---|---|
| Modules | Module 1 (6 lessons) | Modules 1–12 (72 lessons) |
| Incidents | #1, #2 | All 20 |
| Clusters | staging | all five regions/clusters |
| Terminal | full documented command set | full |
| Prod views | read-only | full, including actions |
| Logs | read-only viewer | full explorer, saved searches, alerts |
| Deploy/rollback | read-only revision view | full deploy, canary, rollback |
| Recovery | posture summary + useful paywall | full policies, runs, restore, DR drills |
| Capstones/assessments | locked with outline | 3 capstones + 2 assessments |
| Spaced review | locked | 4 drills |
| Progress export | no | yes |
| Price | $0 | $24/mo or $199/yr |

Gating is server-enforced: paid lesson/incident bodies and solutions are not sent to unentitled
clients. Locked pages show an outline and exact unlock CTA, never a blank wall.

## 9. Learning outcomes (by the end)

A learner can inspect images/layers/digests; build/run/debug containers from symptoms; explain
isolation; wire networking, volumes, config, and secrets; read and validate manifests; operate
Deployments, StatefulSets, DaemonSets, Jobs, CronJobs; debug scheduling and node pressure; operate
Services, Ingress, DNS, NetworkPolicies; configure and debug probes; troubleshoot CrashLoop,
ImagePullBackOff, Pending, OOMKilled, Evicted, NotReady; explain RBAC/quota boundaries; run rolling,
canary, and blue-green releases and reverse them safely; read SLOs, RED/USE, events, alerts, traces;
query logs including previous containers and correlate to traces; diagnose container health from
probes/restarts/exit codes/OOM history; cordon/drain safely; explain control-plane failure modes;
define and prove RPO/RTO; run backup/restore and DR drills; write a runbook and blameless postmortem.

## 10. Completion and readiness

- A lesson completes when all its checks pass, not when the page is scrolled.
- An incident completes when its 3–6 checks pass and the debrief is submitted.
- XP is derived and awarded once per source: lessons 10–25, labs 25, incidents 50–150, capstones
  250, assessments 400, backup/restore drills 75, module completion 100.
- Readiness is weighted skill coverage from evidence, not total XP. Replaying one easy lab cannot
  make someone "100% ready."
- Progress is visible as skills matrix, readiness, hours, labs, incidents, drills, and a shift
  report. Export is a versioned JSON on Pro.

## 11. Content quality bar

Every lesson **must** have: (a) a real workplace artifact, (b) at least one command the learner runs,
(c) one judgment call with more than one plausible answer, (d) a debrief that connects to the next
lesson, (e) a measurable check. No filler, no "read this and click next," no quiz-only lessons.

Every incident **must** have: evidence supporting more than one hypothesis, a root cause the learner
can prove, a runbook excerpt that is not a copy-paste solution, 3–6 checks with observed values, and
a debrief naming the systemic fix.

Every capstone **must** have: a brief, a real artifact, 5–8 checks, a written debrief, and a timer
that reflects the 4-hour estimate. Every assessment must be practical, time-boxed, and rubric-scored.

Voice: senior friend, specific nouns, dry, never corporate. If a sentence sounds like a press
release, rewrite it.

## 12. Build order (so the app is testable early)

Module 1 + incidents 1–2 → terminal/health/revision engine → Modules 2–4 → incidents 3–8 →
logs/observability → Modules 5–8 → incidents 9–12 → Deploy/rollback → Module 9 → incidents 13–16 →
Recovery → Modules 10–11 → incidents 17–19 → Module 12 + capstones + assessments + incident 20.

If time gets tight, the gap is flagged with a concrete list rather than filled with lorem ipsum or a
silently reduced claim. The default is 72 authored lessons; quality is not negotiable.

## 13. Out of scope

Certification exam simulation with proctoring, an AI tutor, live real-cluster labs, operators/CRDs
deep-dives, service mesh deep-dives, Terraform, and multi-user cohorts. These may become backlog
items; they are not part of the 100 hours.
