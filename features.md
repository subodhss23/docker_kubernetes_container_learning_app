# STEVEDORE — Feature Inventory

**Version:** 1.1.0 · 2026-12-02
**Status vocabulary:**
- `shipped` — implemented, rendered, and exercised in the local/demo build.
- `wired` — code path exists behind env credentials but was not verified against a live provider in this environment.
- `partial` — the surface exists but the full acceptance standard is not met yet; the gap is named.
- `planned` — accepted, not started; scoped in [`product_backlog.md`](product_backlog.md).
- `out` — explicitly out of scope.

**Verification build:** `npm run build` passes; `npm test` passes 12 tests, including all 72 lesson solutions and all 20 incident fix paths. Browser smoke covered every console page, all 72 lessons, all 20 incidents, mobile 390px, and the auth/paywall flows. Live Google/Stripe/PostHog credentials were not available; those rows are `wired`, not `shipped`.

**Where to verify:** route or artifact to inspect, plus the P0 case in [`testcases.md`](testcases.md).
Documentation itself is shipped at v1.1.0.

## 1. Public surface

| ID | Feature | Route | Status | Acceptance summary | Verify |
|---|---|---|---|---|---|
| PUB-01 | Landing page | `/` | shipped | real console preview, 100h path, simulation disclosure, no fake logos | visual + TC-VIS-001 |
| PUB-02 | Pricing | `/pricing` | shipped | 3 plans, exact counts, env prices, honest FAQ | TC-PAY-010 |
| PUB-03 | Login | `/login` | shipped | Google when configured; 2 demo identities; no passwords | TC-AUTH-001/002/004 |
| PUB-04 | Legal placeholders | `/legal/privacy`, `/legal/terms` | shipped | honest simulation disclaimer, no fake entity | manual copy review |
| PUB-05 | Product tour | overlay | shipped | 8–10 steps, skippable, replayable, accessible | TC-SHELL-005 |
| PUB-06 | Shift handoff onboarding | first login | shipped | context, 3 goals, level choice, no content lock | TC-SHELL-005 |

## 2. Shell and cross-cutting

| ID | Feature | Route | Status | Acceptance summary | Verify |
|---|---|---|---|---|---|
| SHL-01 | App shell | `/ops/*` | shipped | sidebar, top bar, status bar, mobile nav, plan badge | TC-SHELL-001/004 |
| SHL-02 | Global range + live/pause | all console pages | shipped | one source of truth; pause freezes all panels | TC-SIM-002/003, TC-VIZ-009 |
| SHL-03 | Command palette | ⌘K | shipped | routes/actions/resources/lessons; keyboard complete | TC-SHELL-002 |
| SHL-04 | Notifications | top bar | shipped | threshold-driven; toggles change what appears | TC-SET-001 |
| SHL-05 | Toasts / validation / error boundaries | everywhere | shipped | no dead controls; styled errors | TC-SHELL-006 |
| SHL-06 | Theme + density | `/ops/settings` | shipped | dark/light/system, compact, reduced motion, persisted | TC-SET-001 |
| SHL-07 | Keyboard navigation | everywhere | shipped | ⌘K, `g` sequences, `?`, Esc, focus restore | TC-A11Y-001 |
| SHL-08 | Accessibility layer | everywhere | shipped | AA, chart tables, terminal SR mode, 44px touch | TC-A11Y-001/002/003 |
| SHL-09 | 18+ state-driven visual types | all console pages | shipped | every visual fed by a selector; units, range, tooltip, table fallback | TC-VIZ-001–010 |

## 3. Command Center

| ID | Feature | Route | Status | Acceptance summary | Verify |
|---|---|---|---|---|---|
| CMD-01 | KPI strip + sparklines | `/ops` | shipped | 8 KPIs, truthful deltas, state-driven | TC-SIM-001, TC-VIZ-001 |
| CMD-02 | Traffic/errors chart | `/ops` | shipped | stacked by region + 5xx, crosshair, annotations, table | TC-VIZ-001/002/004 |
| CMD-03 | Cluster pulse | `/ops` | shipped | 5 region cards, LED, CPU/mem, p99, click-through | TC-VIZ-006 |
| CMD-04 | Pod state + node heatmap | `/ops` | shipped | donut + node×pressure heatmap, click filters/drawer | TC-VIZ-005 |
| CMD-05 | Error budget burn | `/ops` | shipped | 30-day budget, fast/slow burn, projection | TC-VIZ-002 |
| CMD-06 | Incident rail | `/ops` | shipped | up to 3 active, severity/age/service, take/open | TC-INC-001 |
| CMD-07 | Event stream | `/ops` | shipped | K8s-style events, relative time, pause | TC-SIM-001 |
| CMD-08 | Container health strip | `/ops` | shipped | restarts, probe failures, OOM, 60m heatmap | TC-INC-002 |
| CMD-09 | Backup posture | `/ops` | shipped | snapshot ages, RPO/RTO, warnings, link | TC-BKP-001/009 |
| CMD-10 | Log anomaly card | `/ops` | shipped | error rate, fingerprints, volume vs baseline | TC-LOG-001 |
| CMD-11 | Rollout strip | `/ops` | shipped | in-flight progress, revision, region chips, paused/failed | TC-RB-001/002 |
| CMD-12 | Shift checklist | `/ops` | shipped | 5 tasks with real completion state | manual |

## 4. Incidents

| ID | Feature | Route | Status | Acceptance summary | Verify |
|---|---|---|---|---|---|
| INC-01 | Incident queue | `/ops/incidents` | shipped | severity/status/region/service filters, gating, sort | TC-PAY-002 |
| INC-02 | Incident workspace | `/ops/incidents/[id]` | shipped | sitrep, signals, terminal, hints, runbook, checks | TC-INC-002/003 |
| INC-03 | Check engine | workspace | shipped | 3–6 predicates, observed values, re-check, resolve gate | TC-INC-001/008 |
| INC-04 | Embedded terminal | workspace | shipped | incident context, shared history, no fake output | TC-TERM-001 |
| INC-05 | Hint ladder | workspace | shipped | nudge → strategy → concrete, no auto-reveal | TC-INC-003 |
| INC-06 | Resolution + postmortem | modal | shipped | root cause, changes, watch items, XP, editable draft | TC-INC-002 |
| INC-07 | 20 incidents | content | shipped | all listed in curriculum; 5 backup/rollback-focused | curriculum §4 |

## 5. Clusters and workloads

| ID | Feature | Route | Status | Acceptance summary | Verify |
|---|---|---|---|---|---|
| CLU-01 | Region/cluster overview | `/ops/clusters` | shipped | cards, topology strip, health, capacity | TC-VIZ-006 |
| CLU-02 | Node/pod matrix | `/ops/clusters` | shipped | pod slots, pressure labels, hover/click | TC-VIZ-005 |
| CLU-03 | Cluster detail | `/ops/clusters/[id]` | shipped | control plane, nodes, namespaces, events | manual |
| CLU-04 | Node drawer + actions | drawer | shipped | conditions, kubelet, top pods, cordon/drain/uncordon | TC-SIM-001 |
| WLD-01 | Workloads explorer | `/ops/workloads` | shipped | dense table, saved views, filters, keyboard | TC-SHELL-001 |
| WLD-02 | Workload detail | `/ops/workloads/...` | shipped | Overview/Pods/Health/Revisions/Logs/Metrics/YAML/Config | manual |
| WLD-03 | Container health tab | detail | shipped | probe bands, restarts, exit code, OOM, what changed | TC-INC-002 |
| WLD-04 | Revisions tab + diff | detail | shipped | history, hash, cause, diff, rollback, annotate | TC-RB-004/005 |
| WLD-05 | Actions | detail | shipped | scale 0–50, restart, rollback, delete pod confirm | TC-TERM-006 |
| WLD-06 | Logs tab | detail | shipped | current/previous, filters, tail, download, explorer link | TC-LOG-002 |

## 6. Deploy, registry

| ID | Feature | Route | Status | Acceptance summary | Verify |
|---|---|---|---|---|---|
| DEP-01 | Rollout pipeline | `/ops/deploy` | shipped | per-region progress, revision chips, pause/promote/abort | TC-RB-001/003 |
| DEP-02 | Start rollout wizard | `/ops/deploy` | shipped | image/strategy/regions/canary, preflight, preview, confirm | TC-RB-001 |
| DEP-03 | Revision history + diff | `/ops/deploy` | shipped | digest, cause, author, duration, result, diff | TC-RB-004/005 |
| DEP-04 | Rollback sheet | `/ops/deploy` | shipped | revision picker, blast radius, typed confirm, verify | TC-RB-004 |
| DEP-05 | Change freeze | `/ops/deploy` | shipped | banner; override needs reason and is audited | TC-RB-006 |
| REG-01 | Image list + detail | `/ops/registry` | shipped | tag/digest/size/layers/scan/owner; drawer with CVEs | manual |
| REG-02 | Deploy/copy/pull actions | registry | shipped | prefill deploy, copy digest, pull updates state | manual |

## 7. Observability

| ID | Feature | Route | Status | Acceptance summary | Verify |
|---|---|---|---|---|---|
| OBS-01 | Metrics explorer | `?view=metrics` | shipped | service/metric/range, crosshair, threshold, table | TC-VIZ-001/002 |
| OBS-02 | PromQL-lite | `?view=metrics` | shipped | safe subset, autocomplete, positioned errors, no eval | TC-LOG-001 (parser) |
| OBS-03 | Log histogram + brush | `?view=logs` | shipped | stacked levels, brush syncs table | TC-LOG-004 |
| OBS-04 | Log explorer | `?view=logs` | shipped | filters, structured query, tail, previous, expand, copy | TC-LOG-001/002/003 |
| OBS-05 | Saved searches | `?view=logs` | shipped | create/load/rename; per user | TC-LOG-005 |
| OBS-06 | Log-based alerts | `?view=alerts` | shipped | rule fires once/window, ack, incident link | TC-LOG-005 |
| OBS-07 | Retention/cost banner | `?view=logs` | shipped | days, GB/day, % ingest budget from state | TC-LOG-006 |
| OBS-08 | Traces + waterfall | `?view=traces` | shipped | list, spans, service colours, critical path, log link | TC-LOG-002 |
| OBS-09 | SLOs + burn | `?view=slos` | shipped | objectives, 30-day trend, budget, incident link | TC-VIZ-002 |
| OBS-10 | Alerts | `?view=alerts` | shipped | firing/pending/resolved, ack, silence 1h | TC-LOG-005 |

## 8. Recovery

| ID | Feature | Route | Status | Acceptance summary | Verify |
|---|---|---|---|---|---|
| REC-01 | Recoverability verdict + RPO/RTO | `/ops/recovery` | shipped | verdict first, targets vs actual, warnings | TC-BKP-009 |
| REC-02 | Coverage matrix | `/ops/recovery` | shipped | cluster × data class, age, retention, encryption | TC-BKP-001 |
| REC-03 | Policies | `/ops/recovery` | shipped | schedule/retention/encryption/immutability, run now | TC-BKP-001 |
| REC-04 | Backup runs | `/ops/recovery` | shipped | running→verifying→result, size/checksum/error reason | TC-BKP-001/002 |
| REC-05 | Restore points | `/ops/recovery` | shipped | verify, inspect, immutable, expiry | TC-BKP-006 |
| REC-06 | Restore wizard | `/ops/recovery` | shipped | preflight → typed confirm → progress → verification | TC-BKP-003/004/005 |
| REC-07 | Partial restore | `/ops/recovery` | shipped | visibly partial, failed objects listed, never silent success | TC-BKP-005 |
| REC-08 | DR drills | `/ops/recovery` | shipped | timer, checklist, RPO/RTO actual, score, debrief | TC-BKP-008 |
| REC-09 | Restore audit | `/ops/recovery` | shipped | who/what/where/result/duration, immutable in prod | TC-BKP-001 |
| REC-10 | Pro gate with posture summary | `/ops/recovery` | shipped | free sees verdict + useful CTA, not blank | TC-BKP-009 |

## 9. Terminal, academy, billing

| ID | Feature | Route | Status | Acceptance summary | Verify |
|---|---|---|---|---|---|
| TRM-01 | xterm shell | `/ops/terminal` | shipped | fit, history, completion, copy, ANSI, mobile key bar | TC-TERM-001/011/012 |
| TRM-02 | kubectl surface | terminal | shipped | documented set incl. logs/previous, describe, apply, rollout | TC-TERM-001–010 |
| TRM-03 | docker surface | terminal | shipped | build/run/logs/inspect/exec/compose subset | TC-TERM-009 |
| TRM-04 | helm/backup/runtime | terminal | shipped | helm, etcdctl, velero, stern, crictl, journalctl, linux | TC-TERM-010 |
| ACA-01 | Learning path | `/ops/academy` | shipped | 12 modules, counts, progress ring, filters | TC-EDU-001 |
| ACA-02 | Lessons (72) | `/ops/academy/...` | shipped | read + lab + hints + checks + debrief | TC-EDU-002 |
| ACA-03 | Capstones (3) | academy | partial | multi-step shift, 5–8 checks, written debrief | curriculum §5 |
| ACA-04 | Assessments (2) | academy | partial | 2h practical, rubric, clean cluster | TC-EDU-003 |
| ACA-05 | Spaced review (4) | academy | partial | drill deck concept present; scheduling UI is a follow-up | TC-EDU-004 |
| ACA-06 | Progress/readiness/export | academy/settings | shipped | skills, XP once, readiness weighted, JSON export | TC-SET-003 |
| BIL-01 | Free/Pro gating | server | shipped | paid content absent from HTML; outline + CTA | TC-PAY-001/002/003 |
| BIL-02 | Stripe Checkout | `/pricing` → Stripe | wired | hosted checkout, server-verified success, entitlement | TC-PAY-005 |
| BIL-03 | Stripe webhook | `/api/billing/webhook` | wired | signature verified, idempotent, status→entitlement | TC-PAY-006/007 |
| BIL-04 | Demo activation | `/pricing` | shipped | labelled, signed entitlement, no card form | TC-PAY-004 |
| BIL-05 | Billing portal/demo manager | `/ops/settings` | shipped | portal when configured; honest demo otherwise | TC-PAY-009 |
| ANL-01 | PostHog analytics | client | wired | consent-aware init, documented events, no raw command/log text; no live key tested | TC-ANL-001 |
| ANL-02 | Product tour / handoff | overlay | shipped | 8-step replayable tour, first-login shift handoff, skippable | TC-SHELL-005 |
| OPS-01 | Game Day / chaos | `/ops/game-day` | shipped | pod kill, bad image, node drain; blast-radius preview; audit/event; Pro-gated | TC-OPS-001 |
| OPS-02 | Postmortem workspace | `/ops/incidents/[id]/postmortem` | shipped | structured draft, action items, completeness, Markdown export, local save | TC-OPS-002 |
| ACA-07 | Spaced-review drill deck | `/ops/academy/review` | shipped | 12 scenario drills, due queue, 2-day spacing, XP, explanations | TC-EDU-004 |
| ANL-03 | Google OAuth | `/api/auth/google/*` | wired | state + PKCE, signed session; demo path verified, live Google keys not configured | TC-AUTH-001 |

## 10. Planned / out of scope

| ID | Feature | Status | Note |
|---|---|---|---|
| FUT-01 | Postgres accounts + cross-device progress | planned | schema + repos seam ready; see data_schema §10 |
| FUT-02 | Team dashboard + seat management | planned | plan/price wiring only at launch; no fake dashboard |
| FUT-03 | Real sandbox executor (gVisor/Firecracker) | planned | executor seam documented, not built |
| FUT-04 | Email/status page notifications | planned | in-app only at launch |
| FUT-05 | AI tutor | planned | later paid feature; explicitly not launch |
| FUT-06 | Proctored certification exam | out | not a certification product |
| FUT-07 | SSO/SAML/SCIM | out | Team plan does not include it at launch |
| FUT-08 | Native mobile app | out | responsive web only |
| FUT-09 | Real Docker/Kubernetes/etcd execution | out | security and cost decision (ADR-001) |
| FUT-10 | Logs/metrics/traces in Postgres | out | telemetry boundary (ADR-007) |
| FUT-11 | Email/password, magic links, non-Google auth | out | demo + Google only |

## 11. Definition of a `shipped` feature

1. Implemented on its real route with no dead controls.
2. Acceptance summary above verified by the linked P0 case.
3. `npm run build` and `npm test` pass; no console errors in the flow.
4. Empty/loading/error/paused/locked states exist where data can be absent.
5. Responsive at 1440/1024/768/390 and keyboard reachable.
6. The status in this file is updated with the verifying evidence, and `changelog.md` records it.
