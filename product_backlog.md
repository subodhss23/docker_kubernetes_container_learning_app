# STEVEDORE — Product Backlog

**Version:** 1.0.0 · 2026-12-02
**Horizon:** Now = the current 100-hour build (Phases 2–9). Next = first 90 days after launch.
Later = 3–12 months. Out = explicitly not doing.

**Status:** the "Now" scope below was delivered in the 1.0.0 local/demo build. It remains in the
backlog as acceptance history, not as open work. "Next" and "Later" are still open.
**Estimate unit:** dev-days for one builder, including tests and docs updates. Content authoring is
estimated separately because it dominates Phase 6.

---

## 1. Now — launch build

### 1.1 Foundation

| ID | Item | Est. | Depends on | Acceptance |
|---|---|---:|---|---|
| B-01 | Scaffold Next.js 16 App Router (JS), port 3014, fonts, tokens, base UI | 2 | — | `npm run dev` on a clean clone; tokens match `design.md`; no UI kit |
| B-02 | App shell: sidebar, top bar, mobile nav, status bar, ⌘K palette | 2.5 | B-01 | shell renders at 1440/1024/768/390; status bar truthful; palette keyboard-complete |
| B-03 | Demo auth + Google OAuth + signed session + route guard | 2 | B-01 | demo and Google paths; tampered cookie rejected; `/ops` guarded; `next` safe |
| B-04 | Entitlement gate + paywall shell (server-enforced) | 1.5 | B-03 | paid content absent from free HTML; locked outline + CTA |
| B-05 | Error boundaries, 404, toasts, empty/loading state primitives | 1 | B-02 | no blank screens; styled errors; toasts accessible |

### 1.2 Simulation

| ID | Item | Est. | Depends on | Acceptance |
|---|---|---:|---|---|
| B-10 | Seed world: regions, clusters, nodes, namespaces, 20 workloads, pods, services | 3 | B-01 | 5 clusters, realistic names/IPs; 18–24 deployments; deterministic seed |
| B-11 | Reducer, tick loop (3s), PRNG, persistence + migration/reset | 2.5 | B-10 | pause/resume, hidden-tab behavior, reload persistence, version reset |
| B-12 | Reconciliation: pods, scheduling, probes, restarts, OOM, eviction | 3 | B-11 | CrashLoop/OOM/Pending/ImagePull states with evidence; health timeline |
| B-13 | Metrics series + seeded noise + incident modifiers | 2 | B-11 | 60–180 points/series; ranges/downsampling; no UI random |
| B-14 | Logs: templates, ring buffers, previous-container, volume, pipeline drop | 3 | B-12 | current/previous correct; 2k–5k lines/source; gap on incident #11 |
| B-15 | Revisions + rollout engine + rollback semantics + verification | 3 | B-12 | rollback creates new revision; diff; pause/abort; checks pass |
| B-16 | Backup/restore/DR engine: policies, runs, points, preflight, verify, drills | 3.5 | B-11 | checksums; partial allowed; RPO/RTO; audit entries |
| B-17 | Action layer + event bus + audit | 1.5 | B-12 | UI and terminal share actions; destructive confirm; audit |
| B-18 | Engine tests (determinism, probes, revisions, logs, backups) | 2 | B-11–B-16 | `npm test` green; failure messages specific |

### 1.3 Terminal

| ID | Item | Est. | Depends on | Acceptance |
|---|---|---:|---|---|
| B-20 | xterm shell, fit, history, completion, sanitization, mobile key bar | 2 | B-02 | usable at 390px; no SSR; capped history; safe output |
| B-21 | Tokenizer/parser: flags, pipes, `&&`, redirection, heredoc | 2 | B-20 | pure tests; quoted strings; parse errors point at input |
| B-22 | kubectl commands | 3.5 | B-21, B-12 | documented set; describe/events/last-state; `--watch`; rollout |
| B-23 | docker/helm/etcdctl/velero/stern/crictl/linux commands | 3 | B-21, B-15/16 | command contract; no host; unknown flags error |
| B-24 | YAML parse/validate/apply + virtual FS | 2 | B-21 | apply/diff; field errors; no real filesystem |
| B-25 | Streams: `logs -f`, `--watch`, cancellable, cleanup | 1 | B-22 | no orphan intervals; Ctrl+C stops; streaming indicator truthful |

### 1.4 Visualization foundation and pages

| ID | Item | Est. | Depends on | Acceptance |
|---|---|---:|---|---|
| B-30 | Chart primitives: scales, axes, tooltip, legend, annotations, panel | 3 | B-01 | shared tokens; keyboard table fallback; reduced motion |
| B-31 | Selectors: series, topology, health timeline, coverage, diff, burn, histogram | 2.5 | B-13/14/16 | pure; tested; ≤240 points; units |
| B-32 | Command Center NOC layout | 3 | B-30/31 | all panels state-driven; asymmetric grid; annotation click |
| B-33 | Incidents queue + workspace + embedded terminal + checks | 3 | B-12, B-20, B-30 | 20 incidents playable; resolve gate; hints; debrief |
| B-34 | Clusters + node matrix + drawer + cordon/drain | 2.5 | B-10/12 | mutations reschedule pods; unsafe actions explained |
| B-35 | Workloads table + detail tabs (health/revisions/logs/metrics/YAML/config) | 3.5 | B-12/14/15 | deep link; actions mutate; previous logs; diff |
| B-36 | Deploy: rollout wizard, canary, promote/abort, revision history, rollback | 3 | B-15, B-30 | state propagates to Command Center; blast radius; freeze |
| B-37 | Registry: images, layers, scans, actions | 2 | B-10 | digest/layers/CVEs; deploy prefill; pull updates state |
| B-38 | Observability: metrics + PromQL-lite, logs + histogram + saved/alert, traces, SLOs, alerts | 4.5 | B-14, B-30, B-21 | all view URLs; parser errors; alert fires; trace link |
| B-39 | Recovery: verdict, matrix, policies, runs, restore wizard, drills, audit | 3.5 | B-16, B-30 | partial restore visible; checksum verification; Pro gate |
| B-40 | Settings: profile, plan, appearance, analytics, notifications, reset, shortcuts | 1.5 | B-03/04 | theme/density persist; two-step reset; analytics honest |

### 1.5 Content

| ID | Item | Est. | Depends on | Acceptance |
|---|---|---:|---|---|
| B-50 | Content schema + loader + lesson/incident/capstone/assessment pages | 2 | B-02 | gated pages; checks render; debrief; progress |
| B-51 | Module 1 (6 lessons) + incidents 1–2 | 3 | B-50, B-33 | free path playable end-to-end; checks specific |
| B-52 | Modules 2–4 + incidents 3–8 | 4 | B-51 | authored, no filler; checks pass/fail correctly |
| B-53 | Modules 5–8 + incidents 9–12 | 4 | B-52 | scheduling/networking/health depth |
| B-54 | Modules 9–12 + incidents 13–19 | 5 | B-53 | rollback/recovery/multi-tenancy depth |
| B-55 | 3 capstones + 2 assessments + 4 spaced drills + incident 20 | 3.5 | B-54 | rubrics, time boxes, debriefs; readiness derived |
| B-56 | Content QA: commands work, checks fail for the right reason, voice pass | 2 | B-55 | every lesson has artifact/command/judgment/dcheck/debrief |

### 1.6 Monetization, polish, QA, ship

| ID | Item | Est. | Depends on | Acceptance |
|---|---|---:|---|---|
| B-60 | Stripe Checkout + success verify + webhook + portal/demo manager | 2 | B-04 | test-mode payment; idempotent replay; demo labelled |
| B-61 | PostHog consent + allowlisted events + no-op mode | 1 | B-03 | no key = no requests; no raw text; opt-out honored |
| B-62 | Landing, pricing, legal, tour, handoff | 3 | B-01/02 | real preview; honest copy; replayable tour |
| B-63 | Responsive pass 1440/1024/768/390 + mobile terminal | 2 | B-32–B-40 | no overflow; terminal usable; incident drawer |
| B-64 | A11y pass: keyboard, focus, contrast, chart tables, SR spot check | 1.5 | pages | P0 a11y cases pass |
| B-65 | Performance pass: bundles, lazy xterm, virtualization, long tasks | 1 | pages | JS budget ~250KB gzip; tick-to-paint <100ms |
| B-66 | Full test pass + docs/changelog/todolist/features reconciliation | 2 | all | P0 green; docs match reality; no dead controls |
| B-67 | Podman image + healthcheck + production build smoke | 1 | B-66 | container runs non-root; `/api/health` green |

**Now total:** ~108 dev-days including content. This is deliberately more than a single 100-hour
sprint; the "100 hours" is the learner path, not the build estimate. Sequence and cut-line below.

### 1.7 Sequencing

```mermaid
gantt
  title Build sequence (logical, not calendar)
  dateFormat  X
  axisFormat  %s
  section Foundation
  scaffold + shell + auth      :b1, 0, 8
  section Simulation
  seed + reducer + health      :b2, 4, 12
  logs + revisions + recovery  :b3, 10, 14
  section Terminal
  shell + commands             :b4, 8, 14
  section Viz
  primitives + Command Center  :b5, 12, 8
  section Pages
  incidents/clusters/workloads :b6, 18, 10
  deploy/registry/observability: b7, 22, 12
  recovery/settings            :b8, 28, 8
  section Content
  modules + incidents          :b9, 24, 18
  section Ship
  billing + polish + QA        :b10, 38, 12
```

### 1.8 Cut line if time is tight

Cut **polish**, not the promise, in this order: light-theme refinements → secondary trace span
filters → registry provenance detail → command palette extras → screenshot set → advanced diff
highlighting. Never silently cut lesson/incident/capstone counts, the four first-class systems, chart
truth, or the 10 tabs. A content gap is reported to the founder with a concrete list; it is not
filled with lorem ipsum.

## 2. Next — first 90 days

| ID | Item | Est. | Depends on | Acceptance |
|---|---|---:|---|---|
| N-01 | Postgres accounts + progress sync (read-through → write-through) | 6 | schema, auth | same progress on two devices; RLS verified with a second org |
| N-02 | Server-side sessions + revocation list | 2 | N-01 | sign-out kills session server-side; admin can revoke |
| N-03 | Team plan: invites, seats, shared billing | 4 | N-01 | 5 seats enforced; no fake team dashboard; owner/admin roles |
| N-04 | Email notifications (backup/rollout weekly) + status copy | 2 | N-01 | opt-in, unsubscribe, no PII leaks |
| N-05 | Assessment attempt limits/cooldowns if abuse appears | 1 | telemetry | readiness score stays meaningful |
| N-06 | Postgres-backed entitlement source of truth | 2 | N-01, N-03 | Stripe status → entitlement; demo path dev-only |
| N-07 | Content QA round 2 with an external SRE reviewer | 4 | launch | every module signed off; issues fixed |
| N-08 | Real-sandbox executor spike (gVisor/Firecracker, one lab) | 5 | launch | proof only, not a product tier; security review first |
| N-09 | Log retention tiers (7/14/30 days) with honest cost math | 3 | N-01 | Pro retention choice; banner reflects it |
| N-10 | Support workflow + in-app contact | 1 | launch | a human can be reached; no fake SLA |

## 3. Later — 3–12 months

| ID | Item | Why later |
|---|---|---|
| L-01 | Real "live cluster" premium tier on sandbox workers | large infra/security surface; only if demand is proven |
| L-02 | AI tutor / hint agent constrained to lesson context | brief excludes at launch; needs cost/eval story |
| L-03 | SSO/SAML/SCIM for Team/Enterprise | procurement-driven; no design partner yet |
| L-04 | Certification-style exam mode (not proctored) | adjacent, not core; risk of becoming an exam mill |
| L-05 | Team progress dashboard and manager reporting | needs seat/org data and a privacy stance |
| L-06 | Scenario authoring SDK / community labs | content quality control problem; later |
| L-07 | Native mobile shell | responsive web is enough at launch |
| L-08 | Terraform/operators/service-mesh modules | possible module 13+; would break the 100-hour count |
| L-09 | Multi-language UI/content | translation cost, voice is a differentiator |
| L-10 | Marketplace for incidents/runbooks | needs authoring, review, payments |

## 4. Explicitly out of scope

Real Docker/Kubernetes/etcd/PVC execution; real high-volume telemetry in Postgres; multi-user
collaboration at launch; team dashboards at launch; SSO/SAML/SCIM; native apps; AI tutor at launch;
proctored exams; non-Google auth; email/password/magic links; fake testimonials/logos; payment
capture without Stripe keys; Kubernetes operator/CRD deep-dives; service-mesh deep-dives; Terraform
at launch.

## 5. Cross-cutting risks

| Risk | Impact | Likelihood | Mitigation | Owner |
|---|---|---|---|---|
| Content quality drops at volume | high | high | build order, quality bar, external review, flag gaps | content |
| Sim/UI drift | high | medium | one reducer, pure selectors, tests | eng |
| Paywall leak | high | medium | server gate, payload tests, no client-only hiding | eng |
| Chart scope explodes | medium | high | 18-type inventory fixed, primitives first, no one-off charts | design/eng |
| Mobile terminal unusable | medium | medium | key bar, fit, 390px gate | eng |
| localStorage corruption | medium | medium | versioning, caps, reset, migration tests | eng |
| Stripe/Google setup gaps | medium | medium | optional by design, demo path tested, setup docs | eng |
| Timeline pressure to fake "done" | high | medium | features.md status honesty, changelog, no dead controls | founder |

## 6. Definition of ready / done

**Ready:** problem and persona named; acceptance criteria testable; dependency identified; design
reference exists; no unresolved product decision.
**Done:** implemented; P0 case passes; `npm run build` + `npm test` green; responsive and keyboard
checked; empty/loading/error states present; docs/features/changelog updated; no dead controls.
