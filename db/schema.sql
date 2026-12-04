-- ============================================================================
-- STEVEDORE — production PostgreSQL schema
-- Version 0.1.0 · 2026-12-02
--
-- The canonical DDL for the production seam described in data_schema.md.
-- The app does NOT require Postgres in local development; the simulation and
-- progress live in localStorage. This schema is what a managed Postgres
-- database looks like once accounts, cross-device progress, entitlements,
-- and audit become server-authoritative.
--
-- TELEMETRY BOUNDARY: this schema stores METADATA only. Log lines, metric
-- samples, and trace spans do NOT live here. Logs go to Loki/object storage,
-- metrics to Prometheus, traces to Tempo/Jaeger. See data_schema.md §7.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS citext;     -- case-insensitive email/slug

-- ---------------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------------
CREATE TYPE org_role AS ENUM ('owner', 'admin', 'member', 'viewer');
CREATE TYPE membership_status AS ENUM ('invited', 'active', 'suspended');
CREATE TYPE plan_tier AS ENUM ('free', 'pro', 'team');
CREATE TYPE subscription_status AS ENUM ('trialing', 'active', 'past_due', 'canceled', 'incomplete', 'unpaid');
CREATE TYPE billing_interval AS ENUM ('monthly', 'yearly');
CREATE TYPE workload_kind AS ENUM ('deployment', 'statefulset', 'daemonset', 'job', 'cronjob');
CREATE TYPE workload_status AS ENUM ('healthy', 'degraded', 'progressing', 'failed', 'unknown');
CREATE TYPE pod_phase AS ENUM ('pending', 'running', 'succeeded', 'failed', 'unknown');
CREATE TYPE container_state AS ENUM ('waiting', 'running', 'terminated');
CREATE TYPE probe_type AS ENUM ('liveness', 'readiness', 'startup');
CREATE TYPE alert_severity AS ENUM ('info', 'warning', 'critical');
CREATE TYPE alert_status AS ENUM ('firing', 'acknowledged', 'silenced', 'resolved');
CREATE TYPE scan_severity AS ENUM ('clean', 'low', 'medium', 'high', 'critical');
CREATE TYPE rollout_strategy AS ENUM ('rolling', 'canary', 'blue_green');
CREATE TYPE rollout_status AS ENUM ('pending', 'progressing', 'paused', 'succeeded', 'failed', 'aborted');
CREATE TYPE data_class AS ENUM ('etcd', 'pvc', 'registry', 'config', 'secrets');
CREATE TYPE backup_status AS ENUM ('queued', 'running', 'verifying', 'succeeded', 'failed', 'partial');
CREATE TYPE restore_status AS ENUM ('pending', 'preflight', 'awaiting_confirmation', 'restoring', 'verifying', 'succeeded', 'partial', 'failed');
CREATE TYPE drill_status AS ENUM ('not_started', 'running', 'passed', 'failed');
CREATE TYPE lesson_kind AS ENUM ('concept', 'lab', 'deep_lab');
CREATE TYPE content_status AS ENUM ('draft', 'published', 'retired');
CREATE TYPE attempt_status AS ENUM ('not_started', 'in_progress', 'completed', 'abandoned');
CREATE TYPE postmortem_status AS ENUM ('draft', 'in_review', 'final');

-- ---------------------------------------------------------------------------
-- TENANCY, IDENTITY, SESSIONS
-- ---------------------------------------------------------------------------
CREATE TABLE organizations (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                citext NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{2,63}$'),
  name                text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  plan_tier           plan_tier NOT NULL DEFAULT 'free',
  stripe_customer_id  text UNIQUE,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz
);
COMMENT ON TABLE organizations IS 'Tenant root. Every tenant-owned row carries org_id.';

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         citext NOT NULL UNIQUE,
  name          text NOT NULL,
  picture_url   text,
  google_sub    text UNIQUE,
  timezone      text NOT NULL DEFAULT 'UTC',
  last_seen_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);
COMMENT ON TABLE users IS 'Global identity. Demo identities are seeded with google_sub = demo:* and no password.';

CREATE TABLE memberships (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        org_role NOT NULL DEFAULT 'member',
  status      membership_status NOT NULL DEFAULT 'active',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, user_id)
);
CREATE INDEX memberships_user_idx ON memberships (user_id, status);

CREATE TABLE invites (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email        citext NOT NULL,
  role         org_role NOT NULL DEFAULT 'member',
  token_hash   text NOT NULL UNIQUE,
  invited_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  expires_at   timestamptz NOT NULL,
  accepted_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX invites_pending_unique ON invites (org_id, email) WHERE accepted_at IS NULL;

CREATE TABLE sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  user_agent  text,
  ip          inet,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz
);
CREATE INDEX sessions_user_expiry_idx ON sessions (user_id, expires_at DESC);

-- ---------------------------------------------------------------------------
-- BILLING
-- ---------------------------------------------------------------------------
CREATE TABLE plans (
  code                 text PRIMARY KEY,
  name                 text NOT NULL,
  price_cents_monthly  integer NOT NULL CHECK (price_cents_monthly >= 0),
  price_cents_yearly   integer NOT NULL CHECK (price_cents_yearly >= 0),
  seat_limit           integer NOT NULL DEFAULT 1 CHECK (seat_limit > 0),
  stripe_price_monthly text,
  stripe_price_yearly  text,
  features             jsonb NOT NULL DEFAULT '{}'::jsonb,
  active               boolean NOT NULL DEFAULT true
);

CREATE TABLE subscriptions (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                  uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  plan_code               text NOT NULL REFERENCES plans(code),
  stripe_subscription_id  text UNIQUE,
  status                  subscription_status NOT NULL,
  billing_interval        billing_interval NOT NULL,
  seats                   integer NOT NULL DEFAULT 1 CHECK (seats > 0),
  current_period_start    timestamptz,
  current_period_end      timestamptz,
  cancel_at_period_end    boolean NOT NULL DEFAULT false,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX subscriptions_one_current ON subscriptions (org_id)
  WHERE status IN ('trialing', 'active', 'past_due');
CREATE INDEX subscriptions_status_idx ON subscriptions (status, current_period_end);

CREATE TABLE entitlements (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  feature_key  text NOT NULL,
  source       text NOT NULL CHECK (source IN ('stripe', 'demo', 'grant')),
  granted_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz,
  UNIQUE (org_id, feature_key)
);
COMMENT ON TABLE entitlements IS 'Derived from subscription status. Demo rows are labelled source=demo and never count as paid.';

CREATE TABLE invoices (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  stripe_invoice_id text NOT NULL UNIQUE,
  amount_cents      integer NOT NULL CHECK (amount_cents >= 0),
  currency          char(3) NOT NULL DEFAULT 'USD',
  status            text NOT NULL,
  period_start      timestamptz,
  period_end        timestamptz,
  hosted_url        text,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invoices_org_created_idx ON invoices (org_id, created_at DESC);

CREATE TABLE stripe_events (
  id               text PRIMARY KEY,
  type             text NOT NULL,
  object_id        text,
  received_at      timestamptz NOT NULL DEFAULT now(),
  processed_at     timestamptz,
  processing_error text
);
COMMENT ON TABLE stripe_events IS 'Webhook idempotency ledger. The Stripe event id is the primary key; replays are no-ops.';

-- ---------------------------------------------------------------------------
-- CONTENT (global, not tenant-owned; published content is readable by all)
-- ---------------------------------------------------------------------------
CREATE TABLE skills (
  id        text PRIMARY KEY,
  name      text NOT NULL,
  category  text NOT NULL
);

CREATE TABLE modules (
  id                text PRIMARY KEY,
  ordinal           integer NOT NULL UNIQUE CHECK (ordinal BETWEEN 1 AND 12),
  slug              text NOT NULL UNIQUE,
  title             text NOT NULL,
  promise           text NOT NULL,
  difficulty        text NOT NULL CHECK (difficulty IN ('foundation', 'core', 'advanced')),
  estimated_minutes integer NOT NULL CHECK (estimated_minutes > 0),
  is_free           boolean NOT NULL DEFAULT false,
  status            content_status NOT NULL DEFAULT 'published',
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE module_skills (
  module_id  text NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  skill_id   text NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  PRIMARY KEY (module_id, skill_id)
);

CREATE TABLE lessons (
  id                text PRIMARY KEY,
  module_id         text NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  ordinal           integer NOT NULL CHECK (ordinal BETWEEN 1 AND 6),
  slug              text NOT NULL UNIQUE,
  title             text NOT NULL,
  kind              lesson_kind NOT NULL DEFAULT 'lab',
  estimated_minutes integer NOT NULL CHECK (estimated_minutes > 0),
  is_free           boolean NOT NULL DEFAULT false,
  body_md           text NOT NULL,
  lab_spec          jsonb NOT NULL DEFAULT '{}'::jsonb,
  status            content_status NOT NULL DEFAULT 'published',
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (module_id, ordinal)
);

CREATE TABLE lesson_steps (
  id         bigserial PRIMARY KEY,
  lesson_id  text NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  ordinal    integer NOT NULL CHECK (ordinal > 0),
  kind       text NOT NULL CHECK (kind IN ('read', 'command', 'check', 'debrief')),
  body_md    text NOT NULL,
  expected   jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (lesson_id, ordinal)
);

CREATE TABLE lesson_checks (
  id           bigserial PRIMARY KEY,
  lesson_id    text NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  key          text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('state', 'command', 'composite')),
  predicate    jsonb NOT NULL,
  explanation  text NOT NULL,
  UNIQUE (lesson_id, key)
);

CREATE TABLE runbooks (
  id             text PRIMARY KEY,
  slug           text NOT NULL UNIQUE,
  title          text NOT NULL,
  symptom        text NOT NULL,
  steps_md       text NOT NULL,
  verification_md text NOT NULL,
  rollback_md    text NOT NULL,
  updated_at     timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE runbooks IS 'In-app runbook excerpts. Not a copy-paste solution; steps require judgment.';

CREATE TABLE incidents (
  id                 text PRIMARY KEY,
  ordinal            integer NOT NULL UNIQUE CHECK (ordinal BETWEEN 1 AND 20),
  module_id          text REFERENCES modules(id) ON DELETE SET NULL,
  slug               text NOT NULL UNIQUE,
  title              text NOT NULL,
  severity           integer NOT NULL CHECK (severity BETWEEN 1 AND 4),
  service            text,
  cluster_code       text,
  namespace          text,
  is_free            boolean NOT NULL DEFAULT false,
  estimated_minutes  integer NOT NULL CHECK (estimated_minutes > 0),
  brief_md           text NOT NULL,
  root_cause_md      text NOT NULL,
  scenario           jsonb NOT NULL DEFAULT '{}'::jsonb,
  runbook_id         text REFERENCES runbooks(id) ON DELETE SET NULL,
  status             content_status NOT NULL DEFAULT 'published',
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE incident_checks (
  id           bigserial PRIMARY KEY,
  incident_id  text NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  key          text NOT NULL,
  explanation  text NOT NULL,
  predicate    jsonb NOT NULL,
  UNIQUE (incident_id, key)
);

CREATE TABLE capstones (
  id                text PRIMARY KEY,
  ordinal           integer NOT NULL UNIQUE CHECK (ordinal BETWEEN 1 AND 3),
  slug              text NOT NULL UNIQUE,
  title             text NOT NULL,
  estimated_minutes integer NOT NULL CHECK (estimated_minutes > 0),
  is_free           boolean NOT NULL DEFAULT false,
  brief_md          text NOT NULL,
  rubric            jsonb NOT NULL DEFAULT '{}'::jsonb,
  status            content_status NOT NULL DEFAULT 'published'
);

CREATE TABLE assessments (
  id                text PRIMARY KEY,
  code              text NOT NULL UNIQUE,
  title             text NOT NULL,
  duration_minutes  integer NOT NULL CHECK (duration_minutes > 0),
  rubric            jsonb NOT NULL DEFAULT '{}'::jsonb,
  status            content_status NOT NULL DEFAULT 'published'
);

-- ---------------------------------------------------------------------------
-- PLATFORM MODEL (simulated metadata persisted for cross-device continuity)
-- ---------------------------------------------------------------------------
CREATE TABLE regions (
  id          text PRIMARY KEY,
  label       text NOT NULL,
  status      text NOT NULL DEFAULT 'healthy' CHECK (status IN ('healthy', 'degraded', 'unavailable')),
  latency_ms  integer NOT NULL DEFAULT 20 CHECK (latency_ms >= 0)
);

CREATE TABLE clusters (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  region_id             text NOT NULL REFERENCES regions(id),
  code                  text NOT NULL,
  k8s_version           text NOT NULL,
  purpose               text NOT NULL CHECK (purpose IN ('production', 'staging', 'edge')),
  status                text NOT NULL DEFAULT 'healthy' CHECK (status IN ('healthy', 'degraded', 'unreachable')),
  control_plane_health  jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, code)
);
CREATE INDEX clusters_region_idx ON clusters (region_id, status);

CREATE TABLE nodes (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                    uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id                uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  name                      text NOT NULL,
  roles                     text[] NOT NULL DEFAULT '{worker}',
  status                    text NOT NULL DEFAULT 'Ready',
  kubelet_version           text NOT NULL,
  allocatable_cpu_millicores integer NOT NULL CHECK (allocatable_cpu_millicores > 0),
  allocatable_mem_mib       integer NOT NULL CHECK (allocatable_mem_mib > 0),
  conditions                jsonb NOT NULL DEFAULT '{}'::jsonb,
  taints                    jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_heartbeat_at         timestamptz,
  UNIQUE (cluster_id, name)
);
CREATE INDEX nodes_cluster_status_idx ON nodes (cluster_id, status);

CREATE TABLE namespaces (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id               uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id           uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  name                 text NOT NULL,
  labels               jsonb NOT NULL DEFAULT '{}'::jsonb,
  quota_cpu_millicores integer CHECK (quota_cpu_millicores >= 0),
  quota_mem_mib        integer CHECK (quota_mem_mib >= 0),
  quota_pods           integer CHECK (quota_pods >= 0),
  UNIQUE (cluster_id, name)
);

CREATE TABLE workloads (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id         uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  namespace_id       uuid NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
  name               text NOT NULL,
  kind               workload_kind NOT NULL,
  image_ref          text NOT NULL,
  replicas_desired   integer NOT NULL DEFAULT 1 CHECK (replicas_desired BETWEEN 0 AND 50),
  selector           jsonb NOT NULL DEFAULT '{}'::jsonb,
  strategy           rollout_strategy NOT NULL DEFAULT 'rolling',
  status             workload_status NOT NULL DEFAULT 'unknown',
  current_revision   integer NOT NULL DEFAULT 1 CHECK (current_revision > 0),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz,
  UNIQUE (namespace_id, name, kind)
);
CREATE INDEX workloads_cluster_status_idx ON workloads (org_id, cluster_id, status);
CREATE INDEX workloads_image_idx ON workloads (image_ref);

CREATE TABLE workload_revisions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workload_id    uuid NOT NULL REFERENCES workloads(id) ON DELETE CASCADE,
  revision       integer NOT NULL CHECK (revision > 0),
  image_ref      text NOT NULL,
  image_digest   text,
  template_hash  text NOT NULL,
  replicas       integer NOT NULL CHECK (replicas BETWEEN 0 AND 50),
  change_cause   text NOT NULL,
  author_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded', 'rolled_back', 'failed')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workload_id, revision)
);
CREATE INDEX revisions_workload_latest_idx ON workload_revisions (workload_id, revision DESC);

CREATE TABLE pods (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                  uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id              uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  namespace_id            uuid NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
  workload_id             uuid REFERENCES workloads(id) ON DELETE SET NULL,
  node_id                 uuid REFERENCES nodes(id) ON DELETE SET NULL,
  name                    text NOT NULL,
  phase                   pod_phase NOT NULL DEFAULT 'pending',
  qos_class               text CHECK (qos_class IN ('Guaranteed', 'Burstable', 'BestEffort')),
  restart_count           integer NOT NULL DEFAULT 0 CHECK (restart_count >= 0),
  last_exit_code          integer,
  last_termination_reason text,
  created_at              timestamptz NOT NULL DEFAULT now(),
  started_at              timestamptz,
  finished_at             timestamptz,
  deleted_at              timestamptz,
  UNIQUE (cluster_id, name)
);
CREATE INDEX pods_cluster_phase_idx ON pods (cluster_id, phase) WHERE deleted_at IS NULL;
CREATE INDEX pods_workload_idx ON pods (workload_id) WHERE deleted_at IS NULL;
CREATE INDEX pods_node_idx ON pods (node_id) WHERE deleted_at IS NULL;

CREATE TABLE containers (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  pod_id           uuid NOT NULL REFERENCES pods(id) ON DELETE CASCADE,
  name             text NOT NULL,
  image_ref        text NOT NULL,
  state            container_state NOT NULL DEFAULT 'waiting',
  state_reason     text,
  restart_count    integer NOT NULL DEFAULT 0 CHECK (restart_count >= 0),
  last_exit_code   integer,
  oom_killed       boolean NOT NULL DEFAULT false,
  started_at       timestamptz,
  finished_at      timestamptz,
  UNIQUE (pod_id, name)
);

CREATE TABLE container_state_history (
  id           bigserial PRIMARY KEY,
  org_id       uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  container_id uuid NOT NULL REFERENCES containers(id) ON DELETE CASCADE,
  state        container_state NOT NULL,
  reason       text,
  exit_code    integer,
  observed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX container_history_recent_idx ON container_state_history (container_id, observed_at DESC);
COMMENT ON TABLE container_state_history IS 'Sampled state transitions for the health timeline. Retain 30 days; not a telemetry store.';

CREATE TABLE health_probes (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                 uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  container_id           uuid NOT NULL REFERENCES containers(id) ON DELETE CASCADE,
  probe_type             probe_type NOT NULL,
  path                   text,
  port                   integer CHECK (port BETWEEN 1 AND 65535),
  initial_delay_seconds  integer NOT NULL DEFAULT 0 CHECK (initial_delay_seconds >= 0),
  period_seconds         integer NOT NULL DEFAULT 10 CHECK (period_seconds > 0),
  timeout_seconds        integer NOT NULL DEFAULT 1 CHECK (timeout_seconds > 0),
  failure_threshold      integer NOT NULL DEFAULT 3 CHECK (failure_threshold > 0),
  success_threshold      integer NOT NULL DEFAULT 1 CHECK (success_threshold > 0),
  UNIQUE (container_id, probe_type)
);

CREATE TABLE probe_results (
  id           bigserial PRIMARY KEY,
  org_id       uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  probe_id     uuid NOT NULL REFERENCES health_probes(id) ON DELETE CASCADE,
  ok           boolean NOT NULL,
  detail       text,
  observed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX probe_results_recent_idx ON probe_results (probe_id, observed_at DESC);
COMMENT ON TABLE probe_results IS 'Sampled probe outcomes for incident evidence. Full probe telemetry belongs in Prometheus.';

CREATE TABLE oom_events (
  id           bigserial PRIMARY KEY,
  org_id       uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  container_id uuid NOT NULL REFERENCES containers(id) ON DELETE CASCADE,
  pod_id       uuid NOT NULL REFERENCES pods(id) ON DELETE CASCADE,
  limit_bytes  bigint NOT NULL CHECK (limit_bytes > 0),
  observed_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX oom_events_container_idx ON oom_events (container_id, observed_at DESC);

CREATE TABLE services (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id   uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  namespace_id uuid NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
  name         text NOT NULL,
  type         text NOT NULL DEFAULT 'ClusterIP' CHECK (type IN ('ClusterIP', 'NodePort', 'LoadBalancer')),
  selector     jsonb NOT NULL DEFAULT '{}'::jsonb,
  ports        jsonb NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE (namespace_id, name)
);
CREATE INDEX services_cluster_idx ON services (cluster_id);

CREATE TABLE ingresses (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id        uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  namespace_id      uuid NOT NULL REFERENCES namespaces(id) ON DELETE CASCADE,
  name              text NOT NULL,
  host              text NOT NULL,
  tls_secret_name   text,
  status            text NOT NULL DEFAULT 'healthy',
  UNIQUE (cluster_id, namespace_id, name)
);

CREATE TABLE k8s_events (
  id             bigserial PRIMARY KEY,
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id     uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  namespace_id   uuid REFERENCES namespaces(id) ON DELETE SET NULL,
  pod_id         uuid REFERENCES pods(id) ON DELETE SET NULL,
  type           text NOT NULL CHECK (type IN ('Normal', 'Warning')),
  reason         text NOT NULL,
  message        text NOT NULL,
  count          integer NOT NULL DEFAULT 1 CHECK (count > 0),
  first_seen_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX k8s_events_recent_idx ON k8s_events (cluster_id, last_seen_at DESC);
COMMENT ON TABLE k8s_events IS 'Kubernetes event metadata for the event stream. Cap at 500 per cluster in the app.';

CREATE TABLE images (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  repository   text NOT NULL,
  tag          text NOT NULL,
  digest       text NOT NULL,
  size_bytes   bigint NOT NULL CHECK (size_bytes >= 0),
  pushed_at    timestamptz NOT NULL DEFAULT now(),
  pulled_count integer NOT NULL DEFAULT 0 CHECK (pulled_count >= 0),
  scan_status  scan_severity NOT NULL DEFAULT 'clean',
  owner_team   text,
  UNIQUE (repository, digest)
);
CREATE INDEX images_repo_idx ON images (org_id, repository, pushed_at DESC);

CREATE TABLE image_layers (
  id          bigserial PRIMARY KEY,
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  image_id    uuid NOT NULL REFERENCES images(id) ON DELETE CASCADE,
  ordinal     integer NOT NULL CHECK (ordinal > 0),
  digest      text NOT NULL,
  size_bytes  bigint NOT NULL CHECK (size_bytes >= 0),
  command     text,
  UNIQUE (image_id, ordinal)
);

CREATE TABLE scan_findings (
  id                bigserial PRIMARY KEY,
  org_id            uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  image_id          uuid NOT NULL REFERENCES images(id) ON DELETE CASCADE,
  cve_id            text NOT NULL,
  severity          scan_severity NOT NULL,
  package           text NOT NULL,
  installed_version text NOT NULL,
  fixed_in          text,
  source            text,
  UNIQUE (image_id, cve_id, package)
);
CREATE INDEX scan_findings_severity_idx ON scan_findings (image_id, severity);

CREATE TABLE alerts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id        uuid REFERENCES clusters(id) ON DELETE CASCADE,
  service_id        uuid REFERENCES services(id) ON DELETE SET NULL,
  incident_id       text REFERENCES incidents(id) ON DELETE SET NULL,
  severity          alert_severity NOT NULL,
  title             text NOT NULL,
  status            alert_status NOT NULL DEFAULT 'firing',
  source            text NOT NULL,
  fired_at          timestamptz NOT NULL DEFAULT now(),
  acknowledged_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  acknowledged_at   timestamptz,
  silenced_until    timestamptz,
  resolved_at       timestamptz
);
CREATE INDEX alerts_active_idx ON alerts (org_id, status, fired_at DESC);

CREATE TABLE slos (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  service_id            uuid NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  name                  text NOT NULL,
  objective_pct         numeric(5,2) NOT NULL CHECK (objective_pct BETWEEN 0 AND 100),
  window_days           integer NOT NULL DEFAULT 30 CHECK (window_days BETWEEN 1 AND 90),
  latency_threshold_ms  integer CHECK (latency_threshold_ms > 0),
  error_budget_pct      numeric(5,2) NOT NULL DEFAULT 100 CHECK (error_budget_pct BETWEEN 0 AND 100),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_id, name)
);

CREATE TABLE slo_snapshots (
  id               bigserial PRIMARY KEY,
  org_id           uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  slo_id           uuid NOT NULL REFERENCES slos(id) ON DELETE CASCADE,
  captured_on      date NOT NULL,
  availability_pct numeric(5,2) NOT NULL CHECK (availability_pct BETWEEN 0 AND 100),
  burn_rate        numeric(8,3) NOT NULL CHECK (burn_rate >= 0),
  UNIQUE (slo_id, captured_on)
);

CREATE TABLE rollouts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workload_id     uuid NOT NULL REFERENCES workloads(id) ON DELETE CASCADE,
  strategy        rollout_strategy NOT NULL,
  desired_version text NOT NULL,
  status          rollout_status NOT NULL DEFAULT 'pending',
  canary_pct      smallint NOT NULL DEFAULT 0 CHECK (canary_pct BETWEEN 0 AND 100),
  started_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  started_at      timestamptz NOT NULL DEFAULT now(),
  finished_at     timestamptz,
  failure_reason  text
);
CREATE INDEX rollouts_workload_idx ON rollouts (workload_id, started_at DESC);
CREATE INDEX rollouts_active_idx ON rollouts (org_id, status) WHERE status IN ('pending', 'progressing', 'paused');

CREATE TABLE rollout_steps (
  id            bigserial PRIMARY KEY,
  org_id        uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  rollout_id    uuid NOT NULL REFERENCES rollouts(id) ON DELETE CASCADE,
  step_no       integer NOT NULL CHECK (step_no > 0),
  cluster_id    uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  canary_pct    smallint NOT NULL CHECK (canary_pct BETWEEN 0 AND 100),
  status        rollout_status NOT NULL DEFAULT 'pending',
  started_at    timestamptz,
  finished_at   timestamptz,
  UNIQUE (rollout_id, step_no, cluster_id)
);

CREATE TABLE change_freezes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id  uuid REFERENCES clusters(id) ON DELETE CASCADE,
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  reason      text NOT NULL,
  created_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  CHECK (ends_at > starts_at)
);
CREATE INDEX change_freezes_window_idx ON change_freezes (org_id, starts_at, ends_at);

-- ---------------------------------------------------------------------------
-- LOGS & TRACES — METADATA ONLY
-- ---------------------------------------------------------------------------
CREATE TABLE log_sources (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id     uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  namespace_id   uuid REFERENCES namespaces(id) ON DELETE CASCADE,
  workload_id    uuid REFERENCES workloads(id) ON DELETE SET NULL,
  pod_id         uuid REFERENCES pods(id) ON DELETE SET NULL,
  container_name text NOT NULL,
  backend        text NOT NULL DEFAULT 'loki' CHECK (backend IN ('loki', 'object_storage')),
  retention_days integer NOT NULL DEFAULT 7 CHECK (retention_days BETWEEN 1 AND 30),
  labels         jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX log_sources_workload_idx ON log_sources (workload_id);
COMMENT ON TABLE log_sources IS 'Pointer/metadata for a log stream. Log lines are in Loki/object storage, never here.';

CREATE TABLE saved_log_searches (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          text NOT NULL,
  query_text    text NOT NULL,
  filters       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz,
  UNIQUE (org_id, user_id, name)
);

CREATE TABLE log_alert_rules (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name           text NOT NULL,
  query_text     text NOT NULL,
  threshold      integer NOT NULL CHECK (threshold > 0),
  window_seconds integer NOT NULL CHECK (window_seconds BETWEEN 60 AND 86400),
  severity       alert_severity NOT NULL DEFAULT 'warning',
  enabled        boolean NOT NULL DEFAULT true,
  created_by     uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, name)
);
COMMENT ON TABLE log_alert_rules IS 'Rules evaluated against the log backend; only the rule and outcome are stored here.';

CREATE TABLE log_alert_events (
  id             bigserial PRIMARY KEY,
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  rule_id        uuid NOT NULL REFERENCES log_alert_rules(id) ON DELETE CASCADE,
  alert_id       uuid REFERENCES alerts(id) ON DELETE SET NULL,
  fired_at       timestamptz NOT NULL DEFAULT now(),
  observed_count integer NOT NULL CHECK (observed_count >= 0)
);
CREATE INDEX log_alert_events_rule_idx ON log_alert_events (rule_id, fired_at DESC);

CREATE TABLE trace_links (
  id            bigserial PRIMARY KEY,
  org_id        uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  trace_id      text NOT NULL,
  span_id       text NOT NULL,
  service_name  text NOT NULL,
  log_source_id uuid REFERENCES log_sources(id) ON DELETE SET NULL,
  started_at    timestamptz NOT NULL,
  duration_ms   integer CHECK (duration_ms >= 0),
  status        text NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'error'))
);
CREATE INDEX trace_links_trace_idx ON trace_links (org_id, trace_id);
COMMENT ON TABLE trace_links IS 'Index rows that connect a log line to a trace/span. Span payloads live in Tempo/Jaeger.';

-- ---------------------------------------------------------------------------
-- RECOVERY: BACKUPS, RESTORES, DR
-- ---------------------------------------------------------------------------
CREATE TABLE backup_policies (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                 uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id             uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  namespace_id           uuid REFERENCES namespaces(id) ON DELETE CASCADE,
  data_class             data_class NOT NULL,
  schedule_cron          text NOT NULL,
  retention_daily        integer NOT NULL DEFAULT 7 CHECK (retention_daily >= 0),
  retention_weekly       integer NOT NULL DEFAULT 4 CHECK (retention_weekly >= 0),
  retention_monthly      integer NOT NULL DEFAULT 3 CHECK (retention_monthly >= 0),
  target_bucket          text NOT NULL,
  encrypted              boolean NOT NULL DEFAULT true,
  immutable              boolean NOT NULL DEFAULT true,
  include_selector       jsonb NOT NULL DEFAULT '{}'::jsonb,
  exclude_selector       jsonb NOT NULL DEFAULT '{}'::jsonb,
  verify_cadence_hours   integer NOT NULL DEFAULT 168 CHECK (verify_cadence_hours > 0),
  enabled                boolean NOT NULL DEFAULT true,
  created_by             uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX backup_policies_cluster_idx ON backup_policies (org_id, cluster_id, data_class);

CREATE TABLE backup_runs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  policy_id     uuid NOT NULL REFERENCES backup_policies(id) ON DELETE CASCADE,
  status        backup_status NOT NULL DEFAULT 'queued',
  started_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz,
  size_bytes    bigint CHECK (size_bytes >= 0),
  checksum      text,
  verified_at   timestamptz,
  error_code    text,
  error_summary text,
  logs_ref      text
);
CREATE INDEX backup_runs_policy_idx ON backup_runs (policy_id, started_at DESC);
CREATE INDEX backup_runs_status_idx ON backup_runs (org_id, status, started_at DESC);

CREATE TABLE restore_points (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id    uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  policy_id     uuid REFERENCES backup_policies(id) ON DELETE SET NULL,
  backup_run_id uuid REFERENCES backup_runs(id) ON DELETE SET NULL,
  data_class    data_class NOT NULL,
  scope         text NOT NULL,
  size_bytes    bigint NOT NULL CHECK (size_bytes >= 0),
  checksum      text NOT NULL,
  verified_at   timestamptz,
  immutable     boolean NOT NULL DEFAULT true,
  expires_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (backup_run_id, data_class, scope)
);
CREATE INDEX restore_points_cluster_idx ON restore_points (org_id, cluster_id, created_at DESC);

CREATE TABLE restore_jobs (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  restore_point_id    uuid NOT NULL REFERENCES restore_points(id) ON DELETE RESTRICT,
  target_cluster_id   uuid NOT NULL REFERENCES clusters(id) ON DELETE RESTRICT,
  target_namespace    text NOT NULL,
  requested_by        uuid REFERENCES users(id) ON DELETE SET NULL,
  status              restore_status NOT NULL DEFAULT 'pending',
  preflight           jsonb NOT NULL DEFAULT '{}'::jsonb,
  partial             boolean NOT NULL DEFAULT false,
  started_at          timestamptz NOT NULL DEFAULT now(),
  finished_at         timestamptz
);
CREATE INDEX restore_jobs_point_idx ON restore_jobs (restore_point_id, started_at DESC);

CREATE TABLE restore_verifications (
  id             bigserial PRIMARY KEY,
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  restore_job_id uuid NOT NULL REFERENCES restore_jobs(id) ON DELETE CASCADE,
  check_key      text NOT NULL,
  passed         boolean NOT NULL,
  observed       text,
  expected       text,
  checked_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restore_job_id, check_key)
);

CREATE TABLE volume_snapshots (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id       uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  pvc_name         text NOT NULL,
  restore_point_id uuid REFERENCES restore_points(id) ON DELETE SET NULL,
  size_bytes       bigint NOT NULL CHECK (size_bytes >= 0),
  status           text NOT NULL DEFAULT 'ready' CHECK (status IN ('pending', 'ready', 'failed')),
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE etcd_snapshots (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  cluster_id       uuid NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  restore_point_id uuid REFERENCES restore_points(id) ON DELETE SET NULL,
  revision         bigint NOT NULL CHECK (revision >= 0),
  size_bytes       bigint NOT NULL CHECK (size_bytes >= 0),
  status           text NOT NULL DEFAULT 'ready' CHECK (status IN ('pending', 'saving', 'ready', 'verified', 'failed')),
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE dr_drills (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  scenario_key       text NOT NULL,
  status             drill_status NOT NULL DEFAULT 'not_started',
  started_by         uuid REFERENCES users(id) ON DELETE SET NULL,
  started_at         timestamptz,
  finished_at        timestamptz,
  rpo_seconds_actual integer CHECK (rpo_seconds_actual >= 0),
  rto_seconds_actual integer CHECK (rto_seconds_actual >= 0),
  score              integer CHECK (score BETWEEN 0 AND 100),
  debrief_md         text
);
CREATE INDEX dr_drills_org_idx ON dr_drills (org_id, started_at DESC);

-- ---------------------------------------------------------------------------
-- LEARNING PROGRESS
-- ---------------------------------------------------------------------------
CREATE TABLE lesson_progress (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id          text NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  status             attempt_status NOT NULL DEFAULT 'not_started',
  score_pct          numeric(5,2) CHECK (score_pct BETWEEN 0 AND 100),
  started_at         timestamptz,
  completed_at       timestamptz,
  time_spent_seconds integer NOT NULL DEFAULT 0 CHECK (time_spent_seconds >= 0),
  UNIQUE (org_id, user_id, lesson_id)
);

CREATE TABLE lab_attempts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id        text NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  attempt_no       integer NOT NULL CHECK (attempt_no > 0),
  status           attempt_status NOT NULL DEFAULT 'in_progress',
  started_at       timestamptz NOT NULL DEFAULT now(),
  completed_at     timestamptz,
  duration_seconds integer CHECK (duration_seconds >= 0),
  xp_awarded       integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  UNIQUE (org_id, user_id, lesson_id, attempt_no)
);

CREATE TABLE lab_check_results (
  id          bigserial PRIMARY KEY,
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  attempt_id  uuid NOT NULL REFERENCES lab_attempts(id) ON DELETE CASCADE,
  check_id    bigint NOT NULL REFERENCES lesson_checks(id) ON DELETE CASCADE,
  passed      boolean NOT NULL,
  observed    text,
  checked_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (attempt_id, check_id)
);

CREATE TABLE incident_attempts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  incident_id       text NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  attempt_no        integer NOT NULL CHECK (attempt_no > 0),
  status            attempt_status NOT NULL DEFAULT 'in_progress',
  acknowledged_at   timestamptz,
  started_at        timestamptz NOT NULL DEFAULT now(),
  resolved_at       timestamptz,
  duration_seconds  integer CHECK (duration_seconds >= 0),
  xp_awarded        integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  hint_level        smallint NOT NULL DEFAULT 0 CHECK (hint_level BETWEEN 0 AND 3),
  resolution_note   text,
  UNIQUE (org_id, user_id, incident_id, attempt_no)
);
CREATE INDEX incident_attempts_user_idx ON incident_attempts (org_id, user_id, resolved_at DESC);

CREATE TABLE incident_evidence (
  id          bigserial PRIMARY KEY,
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  attempt_id  uuid NOT NULL REFERENCES incident_attempts(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('metric', 'log', 'probe', 'event', 'revision', 'backup', 'command')),
  payload     jsonb NOT NULL DEFAULT '{}'::jsonb,
  observed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX incident_evidence_attempt_idx ON incident_evidence (attempt_id, observed_at);

CREATE TABLE postmortems (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  incident_attempt_id uuid NOT NULL UNIQUE REFERENCES incident_attempts(id) ON DELETE CASCADE,
  author_user_id      uuid REFERENCES users(id) ON DELETE SET NULL,
  draft_md            text NOT NULL,
  status              postmortem_status NOT NULL DEFAULT 'draft',
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE capstone_attempts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  capstone_id      text NOT NULL REFERENCES capstones(id) ON DELETE CASCADE,
  attempt_no       integer NOT NULL CHECK (attempt_no > 0),
  status           attempt_status NOT NULL DEFAULT 'in_progress',
  started_at       timestamptz NOT NULL DEFAULT now(),
  completed_at     timestamptz,
  duration_seconds integer CHECK (duration_seconds >= 0),
  checks_passed    integer NOT NULL DEFAULT 0 CHECK (checks_passed >= 0),
  checks_total     integer NOT NULL DEFAULT 0 CHECK (checks_total >= 0),
  debrief_md       text,
  UNIQUE (org_id, user_id, capstone_id, attempt_no)
);

CREATE TABLE assessment_attempts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assessment_id  text NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  attempt_no     integer NOT NULL CHECK (attempt_no > 0),
  status         attempt_status NOT NULL DEFAULT 'in_progress',
  started_at     timestamptz NOT NULL DEFAULT now(),
  submitted_at   timestamptz,
  score          numeric(6,2) CHECK (score >= 0),
  max_score      numeric(6,2) CHECK (max_score > 0),
  rubric_scores  jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (org_id, user_id, assessment_id, attempt_no)
);

CREATE TABLE user_skills (
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id       text NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  level          numeric(5,2) NOT NULL DEFAULT 0 CHECK (level BETWEEN 0 AND 100),
  evidence_count integer NOT NULL DEFAULT 0 CHECK (evidence_count >= 0),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id, skill_id)
);

CREATE TABLE xp_ledger (
  id          bigserial PRIMARY KEY,
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_kind text NOT NULL,
  source_id   text NOT NULL,
  points      integer NOT NULL CHECK (points >= 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, user_id, source_kind, source_id)
);
COMMENT ON TABLE xp_ledger IS 'Append-only XP. The unique key makes replaying a lab idempotent.';

CREATE TABLE streaks (
  org_id         uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  current_days   integer NOT NULL DEFAULT 0 CHECK (current_days >= 0),
  longest_days   integer NOT NULL DEFAULT 0 CHECK (longest_days >= 0),
  last_active_on date,
  PRIMARY KEY (org_id, user_id)
);

CREATE TABLE spaced_review_items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_kind   text NOT NULL CHECK (source_kind IN ('lesson', 'incident', 'capstone', 'assessment')),
  source_id     text NOT NULL,
  due_at        timestamptz NOT NULL,
  interval_days integer NOT NULL DEFAULT 1 CHECK (interval_days > 0),
  ease          numeric(3,2) NOT NULL DEFAULT 2.5 CHECK (ease >= 1.3 AND ease <= 3.0),
  last_result   text CHECK (last_result IN ('pass', 'fail', 'skipped')),
  UNIQUE (org_id, user_id, source_kind, source_id)
);
CREATE INDEX spaced_review_due_idx ON spaced_review_items (org_id, user_id, due_at);

CREATE TABLE user_prefs (
  org_id                    uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id                   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  theme                     text NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'system')),
  density                   text NOT NULL DEFAULT 'comfortable' CHECK (density IN ('comfortable', 'compact')),
  reduced_motion            boolean NOT NULL DEFAULT false,
  analytics_opt_in          boolean NOT NULL DEFAULT false,
  incident_severity_min     smallint NOT NULL DEFAULT 3 CHECK (incident_severity_min BETWEEN 1 AND 4),
  notify_rollout_failures   boolean NOT NULL DEFAULT true,
  notify_backup_failures    boolean NOT NULL DEFAULT true,
  notify_log_alerts         boolean NOT NULL DEFAULT true,
  notify_weekly_report      boolean NOT NULL DEFAULT false,
  updated_at                timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id)
);

-- ---------------------------------------------------------------------------
-- OPS: FLAGS, AUDIT
-- ---------------------------------------------------------------------------
CREATE TABLE feature_flags (
  key          text PRIMARY KEY,
  description  text NOT NULL,
  enabled      boolean NOT NULL DEFAULT false,
  rollout_pct  smallint NOT NULL DEFAULT 0 CHECK (rollout_pct BETWEEN 0 AND 100),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE feature_flag_overrides (
  org_id    uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  flag_key  text NOT NULL REFERENCES feature_flags(key) ON DELETE CASCADE,
  enabled   boolean NOT NULL,
  PRIMARY KEY (org_id, flag_key)
);

CREATE TABLE audit_logs (
  id            bigserial PRIMARY KEY,
  org_id        uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action        text NOT NULL,
  target_type   text NOT NULL,
  target_id     text,
  metadata      jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip            inet,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_org_time_idx ON audit_logs (org_id, created_at DESC);
CREATE INDEX audit_logs_target_idx ON audit_logs (target_type, target_id);
COMMENT ON TABLE audit_logs IS 'Append-only operational audit: rollbacks, restores, drains, freezes, billing changes.';

-- ---------------------------------------------------------------------------
-- ROW-LEVEL SECURITY
-- The app connects as a non-owner role (stevedore_app). The request handler sets
--   SET LOCAL app.org_id = '<org uuid>';
-- Content tables (modules, lessons, incidents, capstones, assessments, runbooks)
-- are global and deliberately not RLS-protected.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION current_org_id() RETURNS uuid
  LANGUAGE sql STABLE AS $$
    SELECT nullif(current_setting('app.org_id', true), '')::uuid
  $$;

CREATE OR REPLACE FUNCTION current_user_id() RETURNS uuid
  LANGUAGE sql STABLE AS $$
    SELECT nullif(current_setting('app.user_id', true), '')::uuid
  $$;

DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables tb
      ON tb.table_name = c.table_name AND tb.table_schema = c.table_schema
    WHERE c.table_schema = 'public'
      AND c.column_name = 'org_id'
      AND tb.table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY org_isolation ON %I USING (org_id = current_org_id()) WITH CHECK (org_id = current_org_id())', t);
  END LOOP;
END $$;

-- organizations and users do not carry org_id, so they get explicit policies.
-- A user can see their own row and members of the active org; only their own row is writable.
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_self ON organizations
  USING (id = current_org_id()) WITH CHECK (id = current_org_id());

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_self ON users
  USING (
    id = current_user_id()
    OR EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.user_id = users.id AND m.org_id = current_org_id()
    )
  )
  WITH CHECK (id = current_user_id());

-- Sessions are self-only. Billing webhook code uses a separate server role; stripe_events is not
-- readable by the request-serving role.
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY session_self ON sessions
  USING (user_id = current_user_id()) WITH CHECK (user_id = current_user_id());

-- updated_at helper for application-level triggers (optional)
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;

CREATE TRIGGER organizations_touch BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER users_touch BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER memberships_touch BEFORE UPDATE ON memberships
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER backup_policies_touch BEFORE UPDATE ON backup_policies
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER postmortems_touch BEFORE UPDATE ON postmortems
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

COMMIT;
