# STEVEDORE — Data Schema

**Version:** 1.0.0 · 2026-12-02
**Canonical DDL:** [`db/schema.sql`](db/schema.sql) — 74 tables, validated against PostgreSQL 18.2 (targets 16+).
**Dev mode:** no database. Simulation + progress live in `localStorage` under `stevedore:v1:*`.
**Production:** one PostgreSQL database per app (portfolio convention), multi-tenant by `org_id`.

---

## 1. Principles

1. **Local-first, Postgres-ready.** The schema exists so accounts, cross-device progress,
   entitlements, and audit can become server-authoritative without a redesign. It is not a dev
   dependency.
2. **Every tenant-owned table has `org_id`.** Any `org_id` table is RLS-protected. Content tables
   (modules, lessons, incidents, capstones, assessments, runbooks, skills) are global and readable by
   all authenticated users.
3. **Metadata only for telemetry.** Postgres stores log sources, saved searches, alert rules, trace
   links, and audit. It never stores log lines, metric samples, or spans (§7).
4. **Derived state, not magic booleans.** Entitlements derive from subscription status; readiness
   derives from skills/evidence/XP; rollback creates a new revision row rather than editing history.
5. **Simulated platform rows** exist so a learner's simulated world can sync across devices and so
   incident evidence can be audited. They are explicitly not a real Kubernetes inventory.
6. **Append-only where truth matters:** `audit_logs`, `xp_ledger`, `container_state_history`,
   `probe_results`, `stripe_events`.
7. **Soft delete only where recovery matters:** organizations, users, workloads, pods. Everything
   else uses hard delete with FK cascades, or is immutable.

## 2. Conventions

| Concern | Convention |
|---|---|
| IDs | `uuid` default `gen_random_uuid()` for entities; `bigserial` for append-only event/log-index rows; stable text IDs for content (`M01`, `INC-01`, `CAP-01`, `ASM-01`) |
| Time | `timestamptz` in UTC, `now()` defaults; `date` only for calendar rollups (`captured_on`, `last_active_on`) |
| Money | integer cents, ISO-4217 `char(3)` currency |
| Enums | native PostgreSQL enums for closed vocabularies; `CHECK` for short local lists |
| JSON | `jsonb` for selectors, conditions, manifests, predicates, rubric data; never for columns that are queried/filtered |
| Tenant key | `org_id NOT NULL` + FK + index where dashboard queries filter it |
| Uniqueness | natural keys scoped by tenant, e.g. `UNIQUE (org_id, code)`, `UNIQUE (namespace_id, name, kind)` |
| Text | `text` with `CHECK (length(...))` where a bound matters; `citext` for email/slug |
| Naming | snake_case, plural tables, `<entity>_<verb>` indexes, `<table>_<rule>` constraints |
| Migrations | forward-only, numbered, in `db/migrations/`; destructive changes require a backfill plan |
| RLS | `SET LOCAL app.org_id = '<uuid>'` per request; app role is not the table owner |

## 3. ERD — tenancy and billing

```mermaid
erDiagram
  organizations ||--o{ memberships : has
  users ||--o{ memberships : joins
  organizations ||--o{ invites : sends
  users ||--o{ sessions : owns
  organizations ||--o{ subscriptions : holds
  plans ||--o{ subscriptions : defines
  organizations ||--o{ entitlements : granted
  organizations ||--o{ invoices : billed
  organizations ||--o{ stripe_events : receives

  organizations {
    uuid id PK
    citext slug UK
    text name
    plan_tier plan_tier
    text stripe_customer_id UK
  }
  users {
    uuid id PK
    citext email UK
    text name
    text google_sub UK
  }
  memberships {
    uuid id PK
    uuid org_id FK
    uuid user_id FK
    org_role role
    membership_status status
  }
  subscriptions {
    uuid id PK
    uuid org_id FK
    text plan_code FK
    subscription_status status
    billing_interval billing_interval
    timestamptz current_period_end
  }
  entitlements {
    uuid id PK
    uuid org_id FK
    text feature_key
    text source
    timestamptz expires_at
  }
  invoices {
    uuid id PK
    uuid org_id FK
    text stripe_invoice_id UK
    integer amount_cents
  }
```

`memberships` is the join between global identity and tenant. `users` is intentionally not
org-scoped; a person can belong to two orgs (production follow-up for UI, schema supports it).
`subscriptions` has a partial unique index allowing one `trialing|active|past_due` row per org.

## 4. ERD — platform, health, releases

```mermaid
erDiagram
  regions ||--o{ clusters : hosts
  clusters ||--o{ nodes : runs
  clusters ||--o{ namespaces : contains
  namespaces ||--o{ workloads : owns
  namespaces ||--o{ services : exposes
  namespaces ||--o{ pods : schedules
  workloads ||--o{ pods : creates
  workloads ||--o{ workload_revisions : versions
  nodes ||--o{ pods : runs
  pods ||--o{ containers : contains
  containers ||--o{ health_probes : probes
  health_probes ||--o{ probe_results : results
  containers ||--o{ container_state_history : transitions
  containers ||--o{ oom_events : oom
  images ||--o{ image_layers : layers
  images ||--o{ scan_findings : findings
  services ||--o{ slos : targets
  workloads ||--o{ rollouts : deploys
  rollouts ||--o{ rollout_steps : steps
  clusters ||--o{ change_freezes : freezes
  incidents ||--o{ alerts : pages
```

Key integrity rules: a pod belongs to exactly one namespace and cluster; a workload's
`current_revision` points at a `workload_revisions` row; containers are the unit of health;
`health_probes` is unique per `(container, probe_type)`; a rollback inserts a new revision, never
updates an old one.

## 5. ERD — learning and certification

```mermaid
erDiagram
  modules ||--o{ lessons : contains
  modules ||--o{ module_skills : teaches
  skills ||--o{ module_skills : mapped
  lessons ||--o{ lesson_steps : steps
  lessons ||--o{ lesson_checks : checks
  lessons ||--o{ lesson_progress : progress
  lessons ||--o{ lab_attempts : attempts
  lab_attempts ||--o{ lab_check_results : results
  incidents ||--o{ incident_checks : checks
  incidents ||--o{ incident_attempts : attempts
  incident_attempts ||--o{ incident_evidence : evidence
  incident_attempts ||--o{ postmortems : writes
  capstones ||--o{ capstone_attempts : attempts
  assessments ||--o{ assessment_attempts : attempts
  users ||--o{ user_skills : has
  users ||--o{ xp_ledger : earns
  users ||--o{ spaced_review_items : reviews
  users ||--o{ streaks : keeps
```

Content is global; progress is tenant+user scoped. `xp_ledger` has a unique
`(org_id, user_id, source_kind, source_id)` so replaying a lab cannot farm XP. `user_skills.level` is
derived readiness evidence, not a hand-set score.

## 6. Table catalog

Column lists below are the important columns; `db/schema.sql` is authoritative for every column,
default, constraint, and index. All tenant tables have `org_id uuid NOT NULL REFERENCES
organizations(id) ON DELETE CASCADE` unless stated.

### 6.1 Tenancy, identity, sessions

| Table | Columns (type) | Keys / constraints / indexes |
|---|---|---|
| `organizations` | id uuid PK, slug citext UK, name text, plan_tier enum, stripe_customer_id text UK, created_at/updated_at/deleted_at | slug format CHECK; soft delete |
| `users` | id uuid PK, email citext UK, name, picture_url, google_sub UK, timezone, last_seen_at, created_at/updated_at/deleted_at | email unique; demo identities `google_sub = demo:maya` / `demo:sam` |
| `memberships` | id uuid PK, org_id FK, user_id FK, role org_role, status membership_status, created_at/updated_at | UNIQUE(org_id,user_id); idx(user_id,status) |
| `invites` | id uuid PK, org_id, email citext, role, token_hash text UK, invited_by FK, expires_at, accepted_at | partial unique (org_id,email) where accepted_at is null |
| `sessions` | id uuid PK, user_id FK, token_hash UK, user_agent, ip inet, expires_at, revoked_at | idx(user_id, expires_at desc); production rejects revoked/expired |

### 6.2 Billing

| Table | Columns | Keys / constraints |
|---|---|---|
| `plans` | code text PK, name, price_cents_monthly, price_cents_yearly, seat_limit, stripe_price_monthly/yearly, features jsonb, active | free/pro/team seeded; prices env-mirrored |
| `subscriptions` | id, org_id, plan_code FK, stripe_subscription_id UK, status, billing_interval, seats, current_period_start/end, cancel_at_period_end | partial unique (org_id) for trialing/active/past_due |
| `entitlements` | id, org_id, feature_key, source (`stripe`/`demo`/`grant`), granted_at, expires_at | UNIQUE(org_id,feature_key); demo never counts as paid |
| `invoices` | id, org_id, stripe_invoice_id UK, amount_cents, currency char(3), status, period_start/end, hosted_url | idx(org_id, created_at desc) |
| `stripe_events` | id text PK (Stripe event id), type, object_id, received_at, processed_at, processing_error | PK = idempotency; no card data stored |

### 6.3 Content (global)

| Table | Columns | Keys / constraints |
|---|---|---|
| `skills` | id text PK, name, category | seeded skill taxonomy |
| `modules` | id text PK, ordinal 1–12 UK, slug UK, title, promise, difficulty, estimated_minutes, is_free, status | 12 rows |
| `module_skills` | module_id FK, skill_id FK | PK(module_id, skill_id) |
| `lessons` | id text PK, module_id FK, ordinal 1–6, slug UK, title, kind concept/lab/deep_lab, estimated_minutes, is_free, body_md, lab_spec jsonb, status | UNIQUE(module_id, ordinal); 72 rows |
| `lesson_steps` | id bigserial, lesson_id FK, ordinal, kind read/command/check/debrief, body_md, expected jsonb | UNIQUE(lesson_id, ordinal) |
| `lesson_checks` | id bigserial, lesson_id FK, key, kind state/command/composite, predicate jsonb, explanation | UNIQUE(lesson_id, key); 1–3 per lesson |
| `runbooks` | id text PK, slug UK, title, symptom, steps_md, verification_md, rollback_md, updated_at | used by incidents and in-app docs |
| `incidents` | id text PK, ordinal 1–20 UK, module_id FK, slug UK, title, severity 1–4, service, cluster_code, namespace, is_free, estimated_minutes, brief_md, root_cause_md, scenario jsonb, runbook_id, status | 20 rows; 5 backup/rollback-focused |
| `incident_checks` | id bigserial, incident_id FK, key, explanation, predicate jsonb | UNIQUE(incident_id,key); 3–6 per incident |
| `capstones` | id text PK, ordinal 1–3, slug UK, title, estimated_minutes, is_free, brief_md, rubric jsonb | 3 rows |
| `assessments` | id text PK, code UK, title, duration_minutes, rubric jsonb | 2 rows |

### 6.4 Platform model

| Table | Columns | Keys / constraints / indexes |
|---|---|---|
| `regions` | id text PK, label, status, latency_ms | 5 seeded regions |
| `clusters` | id uuid PK, org_id, region_id FK, code, k8s_version, purpose, status, control_plane_health jsonb | UNIQUE(org_id,code); idx(region_id,status) |
| `nodes` | id, org_id, cluster_id FK, name, roles text[], status, kubelet_version, allocatable_cpu_millicores, allocatable_mem_mib, conditions jsonb, taints jsonb, last_heartbeat_at | UNIQUE(cluster_id,name); idx(cluster_id,status) |
| `namespaces` | id, org_id, cluster_id FK, name, labels jsonb, quota_cpu_millicores/mem_mib/pods | UNIQUE(cluster_id,name) |
| `workloads` | id, org_id, cluster_id, namespace_id, name, kind enum, image_ref, replicas_desired 0–50, selector jsonb, strategy, status, current_revision, deleted_at | UNIQUE(namespace_id,name,kind); idx(org_id,cluster_id,status) |
| `workload_revisions` | id, org_id, workload_id FK, revision int, image_ref, image_digest, template_hash, replicas, change_cause, author_user_id FK, status, created_at | UNIQUE(workload_id,revision); idx(workload_id,revision desc) |
| `pods` | id, org_id, cluster_id, namespace_id, workload_id FK, node_id FK, name, phase, qos_class, restart_count, last_exit_code, last_termination_reason, created_at/started_at/finished_at, deleted_at | UNIQUE(cluster_id,name); partial idx on live pods by cluster/phase, workload, node |
| `containers` | id, org_id, pod_id FK, name, image_ref, state, state_reason, restart_count, last_exit_code, oom_killed, started_at/finished_at | UNIQUE(pod_id,name) |
| `container_state_history` | id bigserial, org_id, container_id FK, state, reason, exit_code, observed_at | idx(container_id, observed_at desc); sampled, retained 30d |
| `health_probes` | id, org_id, container_id FK, probe_type, path, port, initial_delay, period, timeout, failure/success thresholds | UNIQUE(container_id, probe_type) |
| `probe_results` | id bigserial, org_id, probe_id FK, ok bool, detail, observed_at | idx(probe_id, observed_at desc); sampled |
| `oom_events` | id bigserial, org_id, container_id FK, pod_id FK, limit_bytes, observed_at | idx(container_id, observed_at desc) |
| `services` | id, org_id, cluster_id, namespace_id, name, type, selector jsonb, ports jsonb | UNIQUE(namespace_id,name) |
| `ingresses` | id, org_id, cluster_id, namespace_id, name, host, tls_secret_name, status | UNIQUE(cluster_id,namespace_id,name) |
| `k8s_events` | id bigserial, org_id, cluster_id, namespace_id, pod_id, type, reason, message, count, first/last_seen_at | idx(cluster_id,last_seen_at desc); app caps 500/cluster |
| `images` | id, org_id, repository, tag, digest, size_bytes, pushed_at, pulled_count, scan_status, owner_team | UNIQUE(repository,digest); idx(org_id,repository,pushed_at desc) |
| `image_layers` | id bigserial, org_id, image_id FK, ordinal, digest, size_bytes, command | UNIQUE(image_id,ordinal) |
| `scan_findings` | id bigserial, org_id, image_id FK, cve_id, severity, package, installed_version, fixed_in, source | UNIQUE(image_id,cve_id,package) |
| `alerts` | id, org_id, cluster_id, service_id, incident_id, severity, title, status, source, fired_at, acknowledged_by/at, silenced_until, resolved_at | idx(org_id,status,fired_at desc) |
| `slos` | id, org_id, service_id FK, name, objective_pct, window_days, latency_threshold_ms, error_budget_pct | UNIQUE(service_id,name) |
| `slo_snapshots` | id bigserial, org_id, slo_id FK, captured_on date, availability_pct, burn_rate | UNIQUE(slo_id,captured_on); daily rollup |
| `rollouts` | id, org_id, workload_id, strategy, desired_version, status, canary_pct, started_by, started_at/finished_at, failure_reason | idx(workload_id,started_at desc); active partial idx |
| `rollout_steps` | id bigserial, org_id, rollout_id FK, step_no, cluster_id FK, canary_pct, status, timestamps | UNIQUE(rollout_id,step_no,cluster_id) |
| `change_freezes` | id, org_id, cluster_id nullable (null = all), starts_at, ends_at, reason, created_by | CHECK ends_at > starts_at |

### 6.5 Logs and traces metadata — not log storage

| Table | Columns | Keys / constraints |
|---|---|---|
| `log_sources` | id, org_id, cluster_id, namespace_id, workload_id, pod_id, container_name, backend (`loki`/`object_storage`), retention_days 1–30, labels jsonb | idx(workload_id); a pointer, not lines |
| `saved_log_searches` | id, org_id, user_id, name, query_text, filters jsonb, created_at, last_used_at | UNIQUE(org_id,user_id,name) |
| `log_alert_rules` | id, org_id, name, query_text, threshold, window_seconds, severity, enabled, created_by | UNIQUE(org_id,name) |
| `log_alert_events` | id bigserial, org_id, rule_id, alert_id, fired_at, observed_count | idx(rule_id,fired_at desc) |
| `trace_links` | id bigserial, org_id, trace_id, span_id, service_name, log_source_id, started_at, duration_ms, status | idx(org_id,trace_id); span payload lives in Tempo |

### 6.6 Recovery

| Table | Columns | Keys / constraints |
|---|---|---|
| `backup_policies` | id, org_id, cluster_id, namespace_id nullable, data_class enum, schedule_cron, retention_daily/weekly/monthly, target_bucket, encrypted, immutable, include/exclude_selector jsonb, verify_cadence_hours, enabled | idx(org_id,cluster_id,data_class) |
| `backup_runs` | id, org_id, policy_id, status, started/finished_at, size_bytes, checksum, verified_at, error_code, error_summary, logs_ref | idx(policy_id,started_at desc); idx(org_id,status,started_at desc) |
| `restore_points` | id, org_id, cluster_id, policy_id, backup_run_id, data_class, scope, size_bytes, checksum, verified_at, immutable, expires_at | UNIQUE(backup_run_id,data_class,scope) |
| `restore_jobs` | id, org_id, restore_point_id RESTRICT, target_cluster_id RESTRICT, target_namespace, requested_by, status, preflight jsonb, partial bool, timestamps | idx(restore_point_id,started_at desc) |
| `restore_verifications` | id bigserial, org_id, restore_job_id FK, check_key, passed, observed, expected, checked_at | UNIQUE(restore_job_id,check_key) |
| `volume_snapshots` | id, org_id, cluster_id, pvc_name, restore_point_id, size_bytes, status | status pending/ready/failed |
| `etcd_snapshots` | id, org_id, cluster_id, restore_point_id, revision, size_bytes, status | status pending/saving/ready/verified/failed |
| `dr_drills` | id, org_id, scenario_key, status, started_by/at, finished_at, rpo/rto_seconds_actual, score 0–100, debrief_md | idx(org_id,started_at desc) |

### 6.7 Learning progress

| Table | Columns | Keys / constraints |
|---|---|---|
| `lesson_progress` | id, org_id, user_id, lesson_id, status, score_pct, started_at, completed_at, time_spent_seconds | UNIQUE(org_id,user_id,lesson_id) |
| `lab_attempts` | id, org_id, user_id, lesson_id, attempt_no, status, duration_seconds, xp_awarded | UNIQUE(org_id,user_id,lesson_id,attempt_no) |
| `lab_check_results` | id bigserial, org_id, attempt_id, check_id, passed, observed, checked_at | UNIQUE(attempt_id,check_id) |
| `incident_attempts` | id, org_id, user_id, incident_id, attempt_no, status, acknowledged_at, resolved_at, duration_seconds, xp_awarded, hint_level 0–3, resolution_note | UNIQUE(…,attempt_no); idx(org_id,user_id,resolved_at desc) |
| `incident_evidence` | id bigserial, org_id, attempt_id, kind, payload jsonb, observed_at | idx(attempt_id,observed_at) |
| `postmortems` | id, org_id, incident_attempt_id UK, author_user_id, draft_md, status, timestamps | one per attempt |
| `capstone_attempts` | id, org_id, user_id, capstone_id, attempt_no, status, duration_seconds, checks_passed/total, debrief_md | UNIQUE(…,attempt_no) |
| `assessment_attempts` | id, org_id, user_id, assessment_id, attempt_no, status, submitted_at, score, max_score, rubric_scores jsonb | UNIQUE(…,attempt_no) |
| `user_skills` | org_id, user_id, skill_id, level 0–100, evidence_count, updated_at | PK(org_id,user_id,skill_id) |
| `xp_ledger` | id bigserial, org_id, user_id, source_kind, source_id, points, created_at | UNIQUE(org_id,user_id,source_kind,source_id) |
| `streaks` | org_id, user_id, current_days, longest_days, last_active_on | PK(org_id,user_id) |
| `spaced_review_items` | id, org_id, user_id, source_kind, source_id, due_at, interval_days, ease, last_result | UNIQUE(org_id,user_id,source_kind,source_id); idx(due_at) |
| `user_prefs` | org_id, user_id, theme, density, reduced_motion, analytics_opt_in, severity threshold, notification flags | PK(org_id,user_id) |

### 6.8 Ops

| Table | Columns | Keys / constraints |
|---|---|---|
| `feature_flags` | key text PK, description, enabled, rollout_pct 0–100, timestamps | seeded off |
| `feature_flag_overrides` | org_id, flag_key, enabled | PK(org_id,flag_key) |
| `audit_logs` | id bigserial, org_id, actor_user_id, action, target_type, target_id, metadata jsonb, ip inet, created_at | idx(org_id,created_at desc), idx(target_type,target_id); append-only |

## 7. Telemetry boundary — explicit

**Not in Postgres:** log lines, metric samples, span payloads, high-cardinality labels, or raw
terminal output. A 100-hour learner with five clusters would generate more rows in a day than the
entire account/progress dataset in a year, and the bill would be indefensible.

| Signal | Production store | Postgres keeps |
|---|---|---|
| Logs | Loki (or object storage + index) | `log_sources`, `saved_log_searches`, `log_alert_rules`, `log_alert_events` |
| Metrics | Prometheus (retention + remote write) | `slos`, `slo_snapshots` (daily rollups) |
| Traces | Tempo/Jaeger | `trace_links` (trace/span IDs and service) |
| Backups | S3-compatible object storage | policy, run, restore point metadata, checksums |

The local simulation keeps bounded in-memory ring buffers (2,000–5,000 log lines/source,
60–180 metric points/series) because there is no backend at all. Production never writes those
buffers into Postgres.

## 8. Multi-tenancy and RLS

- All `org_id` tables have RLS enabled and a policy:
  `USING (org_id = current_org_id()) WITH CHECK (org_id = current_org_id())`.
- `current_org_id()` reads `current_setting('app.org_id', true)`. Route handlers execute
  `SET LOCAL app.org_id = $1` (and `app.user_id`) inside the transaction; the app role is **not**
  the table owner and does not have `BYPASSRLS`.
- `organizations`, `users`, and `sessions` do not carry `org_id`; they get explicit policies: an org
  sees only itself, a user sees themself plus members of the active org (writes are self-only; signup
  runs as the migration role), and sessions are self-only. Billing tables without `org_id`
  (`stripe_events`) are server-role only.
- Content tables are global read-only for authenticated users. Admin writes go through a migration
  role, not the app role.
- Cross-org access is a Sev-1 defect; every repository query also filters `org_id` explicitly as
  defence in depth (RLS is the net, not the only check).
- Child tables (layers, findings, snapshots, rollout steps, alert events, restore verifications,
  check results, evidence) carry `org_id` derived from the parent; composite FKs are a follow-up.
- Service/admin tasks use a separate role with `BYPASSRLS` and never handle user requests.
- Production follow-up: per-request `org_id` must be derived from the verified session, never from a
  header or query parameter.

## 9. Indexes that matter

| Query | Index |
|---|---|
| Active incidents for a dashboard | `alerts (org_id, status, fired_at DESC)` |
| Pods by cluster/phase | `pods (cluster_id, phase) WHERE deleted_at IS NULL` |
| Revisions for a workload | `workload_revisions (workload_id, revision DESC)` |
| Recent events | `k8s_events (cluster_id, last_seen_at DESC)` |
| Backup posture | `backup_runs (org_id, status, started_at DESC)` |
| Audit trail | `audit_logs (org_id, created_at DESC)` |
| Spaced review due | `spaced_review_items (org_id, user_id, due_at)` |
| Log alert evaluation | `log_alert_rules (org_id, enabled)` (add if the evaluator scans) |
| Active rollout | partial index on `rollouts` where status in pending/progressing/paused |

No index on `metadata`/`payload` JSON at launch. If search becomes a requirement, add a GIN index
deliberately, not by default.

## 10. Migration path (local → production)

1. **Now:** localStorage only. Repos are in-memory/local adapters (`lib/repos/local.js`). No `pg`
   dependency, no migrations run in dev.
2. **Schema apply:** `psql "$DATABASE_URL" -f db/schema.sql` (or numbered migrations derived from
   it). Seed `plans`, `regions`, and content tables from the same JS content modules used by the app.
3. **Accounts:** enable Google OAuth, insert `users` + `organizations` + `memberships` on first
   sign-in, start writing `sessions` for revocation.
4. **Progress sync:** write `lesson_progress`, `lab_attempts`, `incident_attempts`, `xp_ledger` on
   completion; read-through local for anonymous users. Last-write-wins on `updated_at` for the first
   pass, then conflict prompts if needed.
5. **Entitlement:** Stripe webhook → `subscriptions` → derived `entitlements`; server render checks
   entitlement instead of the signed cookie.
6. **Platform/audit:** persist simulated platform snapshots and every destructive action
   (rollback, restore, drain, freeze override) to `audit_logs` for the shift report.
7. **Telemetry:** wire Loki/Prometheus/Tempo; keep only metadata and links in Postgres.
8. **Decommission** the demo entitlement cookie path in production once Stripe is live; keep it for
   local dev only.

Rollback of a migration is a restore from the pre-migration backup, not a down-migration. The schema
is forward-only.

## 11. Retention and data lifecycle

| Data | Default | Notes |
|---|---|---|
| Simulation state | browser | cleared by reset; never uploaded whole |
| `container_state_history`, `probe_results` | 30 days | sampled evidence, not telemetry |
| `k8s_events` | 30 days | app caps 500/cluster live |
| `audit_logs` | 365 days | append-only; extend for enterprise |
| `sessions` | 7 days after expiry | purge job |
| `stripe_events` | 90 days | idempotency window |
| Backups | policy retention (7/4/3) | restore points expire per policy |
| Content | permanent | versioned by migration, not soft delete |
| Deleted orgs | 30-day grace | hard delete cascades after grace |

## 12. Simulation ↔ schema mapping

| Simulation slice | Production table(s) |
|---|---|
| clusters/nodes/namespaces | `clusters`, `nodes`, `namespaces` |
| workloads/pods/containers | `workloads`, `pods`, `containers` |
| revisions/rollouts | `workload_revisions`, `rollouts`, `rollout_steps` |
| probes/restarts/OOM | `health_probes`, `probe_results`, `container_state_history`, `oom_events` |
| logs (bounded buffer) | `log_sources` + external Loki |
| incidents/checks | content `incidents`/`incident_checks` + `incident_attempts`/`incident_evidence` |
| backups/restores | `backup_policies`, `backup_runs`, `restore_points`, `restore_jobs`, `restore_verifications` |
| progress/XP | `lesson_progress`, `lab_attempts`, `incident_attempts`, `xp_ledger`, `user_skills` |
| preferences | `user_prefs` (localStorage in dev) |

## 13. Open schema questions

1. Do we persist the full simulated cluster per user, or only content/progress + a seed? Current
   design: platform tables exist for audit and cross-device evidence, but the seed regenerates the
   world; we do not snapshot 100 pods per user per tick.
2. Team plan needs an org-level invite UI and seat enforcement; schema supports both, product does
   not yet.
3. Assessment attempt limits/cooldowns are a product rule, not a schema constraint, until abuse is
   observed.
4. Postgres partitioning for `audit_logs`/`k8s_events` beyond ~50M rows; not needed at launch.
