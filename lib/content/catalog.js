// Public curriculum catalog. Full lesson bodies live in lib/content/lessons.js
// and are server-gated. This file is safe to ship to every client.

const moduleDefs = [
  {
    id: 'm1',
    number: 1,
    title: 'Container Fundamentals',
    subtitle: 'The box, the layers, and the lie about "it works on my machine."',
    promise: 'Understand what a container actually is, then build, run, inspect, and kill one without guessing.',
    skills: ['containers', 'images', 'docker', 'debugging', 'logs'],
    lessons: [
      ['What a container actually is', 45, 'Namespaces, cgroups, and why a container is not a tiny VM.'],
      ['Images, layers, tags, digests', 45, 'The inventory problem: what you pulled is not always what you think you pulled.'],
      ['Your first Dockerfile', 55, 'Build, run, inspect. Make a small image and read its layer stack.'],
      ['Ports, env, volumes', 45, 'Make a container useful without baking config into the image.'],
      ['Lifecycle, exit codes, restart policies', 45, 'What the runtime is telling you when the process dies.'],
      ['Debug a container that dies immediately', 60, 'Logs, inspect, exec, and the first five things to check.'],
    ],
  },
  {
    id: 'm2',
    number: 2,
    title: 'Images, Builds & Registries',
    subtitle: 'The supply chain starts with a tag you should not trust.',
    promise: 'Build smaller, reproducible images and reason about registries, digests, scans, and promotion.',
    skills: ['images', 'registries', 'builds', 'supply-chain', 'security'],
    lessons: [
      ['Multi-stage builds and smaller images', 50, 'Cut the build tooling out of the runtime image and measure the difference.'],
      ['Layer caching and reproducible builds', 45, 'Why the same Dockerfile produces a different digest and how to stop it.'],
      ['Registry mechanics', 45, 'Pull, tag, push, digest, retention, and the difference between a tag and an identity.'],
      ['Scanning, CVEs, SBOM, provenance', 55, 'Read a finding, find the fixed version, and know when a scan is noise.'],
      ['Immutable tags and promotion', 45, 'Stop shipping latest; promote a digest through environments.'],
      ['Ship a bad image and trace it back', 65, 'A registry incident lab: bad tag, bad cache, bad day.'],
    ],
  },
  {
    id: 'm3',
    number: 3,
    title: 'Container Networking',
    subtitle: 'Every network problem is a DNS problem until proven otherwise.',
    promise: 'Trace a packet from a container to a service and debug the places it gets lost.',
    skills: ['networking', 'dns', 'cncf', 'debugging'],
    lessons: [
      ['Network namespaces, veth, bridge', 50, 'Port mapping and what localhost means inside a container.'],
      ['Container DNS and service discovery', 45, 'How names resolve, and why the answer can be stale or absent.'],
      ['Overlay networks and the CNI model', 55, 'The packet path across nodes without hand-waving.'],
      ['Egress, ingress, NAT, load balancing', 50, 'Where the source IP goes and why the backend sees the wrong one.'],
      ['Network debugging: curl, dig, ss', 55, 'A repeatable drill from name to socket to response.'],
      ['A service that cannot reach its dependency', 65, 'DNS, policy, and the difference between timeout and refused.'],
    ],
  },
  {
    id: 'm4',
    number: 4,
    title: 'Container Storage & State',
    subtitle: 'State is the part that does not come back for free.',
    promise: 'Choose the right storage primitive, understand its failure modes, and restore data safely.',
    skills: ['storage', 'volumes', 'pvcs', 'snapshots', 'state'],
    lessons: [
      ['Writable layers and ephemeral storage', 45, 'What disappears when the container restarts, and why that is usually correct.'],
      ['Volumes, bind mounts, tmpfs', 50, 'The three ways to put data somewhere else.'],
      ['Stateful workloads and stable identity', 50, 'StatefulSets, headless services, and ordered failure.'],
      ['PVs, PVCs, StorageClasses, access modes', 55, 'The storage API and the questions to ask before you provision.'],
      ['Snapshots, cloning, backup hooks', 55, 'Crash-consistent vs application-consistent, and why it matters.'],
      ['A stateful service loses data', 70, 'Diagnose the loss, restore the snapshot, verify the checksum.'],
    ],
  },
  {
    id: 'm5',
    number: 5,
    title: 'Kubernetes Foundations',
    subtitle: 'Desired state, controllers, and the ownership chain.',
    promise: 'Read and write the core objects, then debug them from status instead of vibes.',
    skills: ['kubernetes', 'manifests', 'kubectl', 'controllers'],
    lessons: [
      ['The API object model', 45, 'Desired state, reconciliation, and why Kubernetes keeps fixing your mistake.'],
      ['Pods, ReplicaSets, Deployments', 50, 'The ownership chain and which object actually owns the pod.'],
      ['Your first manifest', 55, 'Apply, diff, validate, delete. Learn what actually changed.'],
      ['Namespaces, labels, selectors', 45, 'The taxonomy of a platform and the selector mismatch that pages you.'],
      ['Services and cluster DNS', 50, 'Stable names for unstable pods, plus the endpoint object.'],
      ['Read events, conditions, status', 60, 'The detective work that happens before you touch a manifest.'],
    ],
  },
  {
    id: 'm6',
    number: 6,
    title: 'Scheduling, Resources & Node Health',
    subtitle: 'The scheduler is not being difficult. It is following the rules you gave it.',
    promise: 'Fix Pending pods, protect nodes, and plan capacity like the bill is real.',
    skills: ['scheduling', 'resources', 'nodes', 'capacity', 'quotas'],
    lessons: [
      ['Requests, limits, QoS classes', 50, 'The difference between a promise and a ceiling.'],
      ['Pending pods: capacity, affinity, taints', 55, 'Five ways a pod can be unschedulable and how to tell them apart.'],
      ['Node pressure, eviction, kubelet', 50, 'What the kubelet does when the node runs out of room.'],
      ['Quotas, LimitRanges, PDBs', 50, 'Multi-team guardrails that do not turn into outages.'],
      ['Capacity planning and headroom', 55, 'Bin-packing, cost, and the difference between safe and lucky.'],
      ['Drain a node without breaking the service', 70, 'Cordon, drain, PDBs, and a reschedule that stays up.'],
    ],
  },
  {
    id: 'm7',
    number: 7,
    title: 'Configuration, Secrets & Container Health',
    subtitle: 'Kubernetes will do exactly what you told it to do. That is the problem.',
    promise: 'Wire config and secrets safely, then diagnose health from probes, exits, restarts, and OOM.',
    skills: ['health', 'probes', 'oom', 'config', 'secrets'],
    lessons: [
      ['ConfigMaps, Secrets, env-from-file', 45, 'The env trap, immutable config, and rotation without a restart spiral.'],
      ['Liveness, readiness, startup probes', 50, 'Three probes, three different failure modes.'],
      ['Container states, exit codes, restart loops', 55, 'Build a health timeline instead of reading a status label.'],
      ['OOMKilled, memory limits, degradation', 55, 'Find the leak, set the limit, and know when to raise it.'],
      ['Graceful shutdown and preStop', 45, 'How to stop a container without dropping requests.'],
      ['Fix a probe that is killing a healthy app', 65, 'A health incident lab with a misleading symptom.'],
    ],
  },
  {
    id: 'm8',
    number: 8,
    title: 'Services, Ingress & Network Policy',
    subtitle: 'Traffic in, traffic out, and the policy in between.',
    promise: 'Debug 502s, DNS failures, and default-deny policies without opening the cluster to everything.',
    skills: ['services', 'ingress', 'tls', 'network-policy', 'dns'],
    lessons: [
      ['ClusterIP, NodePort, LoadBalancer', 45, 'What each service type actually gives you.'],
      ['Ingress, TLS, routing, cert expiry', 55, 'The edge is a service too, and it expires.'],
      ['CoreDNS and discovery failures', 50, 'A DNS failure is a log line and a policy away.'],
      ['NetworkPolicy: default deny', 55, 'Lock it down without breaking the thing that resolves names.'],
      ['Traffic shifting, mTLS, mesh concepts', 45, 'Canary, blue-green, and what a mesh adds (and costs).'],
      ['502s from a selector mismatch', 65, 'The Service has no endpoints. Find out why.'],
    ],
  },
  {
    id: 'm9',
    number: 9,
    title: 'Rollouts, Rollbacks & Release Engineering',
    subtitle: 'Ship it, pause it, undo it, and prove the undo worked.',
    promise: 'Run safe progressive delivery and roll back a bad release with evidence, not hope.',
    skills: ['rollouts', 'rollback', 'revisions', 'canary', 'release'],
    lessons: [
      ['Rolling updates and surge', 45, 'maxSurge, maxUnavailable, and the math of staying available.'],
      ['Revisions, change cause, diff', 50, 'Read the history and understand what changed.'],
      ['Rollback semantics and verification', 55, 'Rollback creates a new revision; verify health, logs, and metrics.'],
      ['Canary, blue-green, progressive delivery', 55, 'Choose the blast radius before you need it.'],
      ['Failed rollout forensics, freeze windows', 50, 'Pause, abort, and explain what happened to the release.'],
      ['Roll back a bad release across three regions', 75, 'A multi-region release lab with a real blast radius.'],
    ],
  },
  {
    id: 'm10',
    number: 10,
    title: 'Observability: Logs, Metrics, Traces & SLOs',
    subtitle: 'Four signals, one question: what is actually happening?',
    promise: 'Query logs, correlate traces, read SLOs, and build an alert that does not cry wolf.',
    skills: ['observability', 'logs', 'metrics', 'traces', 'slo', 'alerting'],
    lessons: [
      ['The four signals', 45, 'Logs, metrics, events, traces, and the question each one answers.'],
      ['Structured logging and pipelines', 55, 'From stdout to a queryable event without losing the context.'],
      ['Log search, retention, cost', 55, 'Query, save, alert, and delete with a retention policy in mind.'],
      ['RED/USE metrics and dashboards', 50, 'Build a panel that answers a question instead of decorating a wall.'],
      ['SLOs, error budgets, burn rates', 55, 'When to page, when to wait, and when the budget is already gone.'],
      ['Alerting, paging, and log-based alerts', 60, 'Write an alert that a human can act on at 2 AM.'],
    ],
  },
  {
    id: 'm11',
    number: 11,
    title: 'Backup, Restore & Disaster Recovery',
    subtitle: 'A backup you have never restored is a rumor.',
    promise: 'Design, run, verify, and restore backups for etcd, PVCs, registry, and config.',
    skills: ['backups', 'restore', 'etcd', 'dr', 'rpo', 'rto'],
    lessons: [
      ['What to back up and why', 50, 'etcd, PVCs, registry, config, secrets: different data, different failure modes.'],
      ['Schedules, retention, immutability', 50, 'RPO is a promise; retention is a bill; immutability is a control.'],
      ['etcd snapshots and control-plane recovery', 60, 'Save it, verify it, restore it, and keep quorum.'],
      ['Volume snapshots and app consistency', 55, 'Crash-consistent is not the same as application-consistent.'],
      ['Restore drills, RPO/RTO, verification', 55, 'Preflight, restore, checksum, smoke test, and measure.'],
      ['Restore a namespace and prove integrity', 80, 'A full recovery lab with a partial-failure trap.'],
    ],
  },
  {
    id: 'm12',
    number: 12,
    title: 'Enterprise Multi-Tenancy, Security & Operations',
    subtitle: 'The platform is a product. Run it like one.',
    promise: 'Operate multi-tenant clusters, RBAC, policy, failover, runbooks, and postmortems.',
    skills: ['multi-tenancy', 'rbac', 'security', 'failover', 'operations'],
    lessons: [
      ['Namespaces as tenancy boundaries', 50, 'Where isolation works and where it leaks.'],
      ['RBAC, service accounts, least privilege', 55, 'Who can do what, and why cluster-admin is a smell.'],
      ['Supply chain, admission, policy', 50, 'Make the safe path the easy path.'],
      ['Multi-region, failover, blast radius', 55, 'Latency, capacity, and the region you did not test.'],
      ['Runbooks, postmortems, change management', 50, 'Write the thing the next operator can actually use.'],
      ['Capstone prep: run a full platform shift', 60, 'Bring the modules together before the final exercises.'],
    ],
  },
];

export const MODULES = moduleDefs.map((m) => {
  const lessons = m.lessons.map(([title, minutes, summary], idx) => ({
    id: `${m.id}-l${idx + 1}`,
    moduleId: m.id,
    moduleNumber: m.number,
    moduleTitle: m.title,
    number: idx + 1,
    title,
    minutes,
    summary,
    free: m.id === 'm1',
    type: 'lesson',
    skills: m.skills,
  }));
  return {
    id: m.id,
    number: m.number,
    title: m.title,
    subtitle: m.subtitle,
    promise: m.promise,
    skills: m.skills,
    free: m.id === 'm1',
    minutes: lessons.reduce((a, l) => a + l.minutes, 0),
    lessons,
  };
});

export const LESSONS = MODULES.flatMap((m) => m.lessons);
export const LESSON_BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]));

export const CAPSTONES = [
  {
    id: 'cap-1',
    title: 'First Ship',
    subtitle: 'Containerize, push, deploy, verify, roll back on purpose.',
    minutes: 240,
    free: false,
    type: 'capstone',
    skills: ['containers', 'registry', 'deploy', 'health', 'rollback'],
    summary: 'Build a service image, push it to the registry, deploy it to staging, wire health checks and logs, then roll back a bad revision and prove it worked.',
  },
  {
    id: 'cap-2',
    title: 'Release Week',
    subtitle: 'A multi-region canary, a bad image, and a postmortem.',
    minutes: 240,
    free: false,
    type: 'capstone',
    skills: ['rollout', 'canary', 'rollback', 'incident', 'slo'],
    summary: 'Run a canary across three regions, hit a bad image, pause and abort, roll back, handle the incident, and write the postmortem.',
  },
  {
    id: 'cap-3',
    title: 'Disaster Day',
    subtitle: 'Restore a namespace, recover etcd, fail over a region.',
    minutes: 240,
    free: false,
    type: 'capstone',
    skills: ['backups', 'restore', 'etcd', 'failover', 'dr'],
    summary: 'Restore a namespace from a volume snapshot, recover the control plane from an etcd snapshot, fail over a region, and prove RPO/RTO with evidence.',
  },
];

export const ASSESSMENTS = [
  {
    id: 'exam-1',
    title: 'Container Operations Practical',
    subtitle: 'Build, inspect, run, debug, network, health, logs.',
    minutes: 120,
    free: false,
    type: 'assessment',
    skills: ['containers', 'networking', 'health', 'logs'],
    summary: 'A time-boxed practical exam on a clean staging cluster. No multiple-choice. You either fixed it or you did not.',
  },
  {
    id: 'exam-2',
    title: 'Platform Operations Practical',
    subtitle: 'Scheduling, rollouts, rollback, observability, recovery.',
    minutes: 120,
    free: false,
    type: 'assessment',
    skills: ['scheduling', 'rollouts', 'recovery', 'observability'],
    summary: 'A time-boxed platform exam covering capacity, rollouts, logs, alerts, backup/restore, and incident response.',
  },
];

export const EXTRA_CONTENT = [...CAPSTONES, ...ASSESSMENTS];
export const EXTRA_BY_ID = Object.fromEntries(EXTRA_CONTENT.map((x) => [x.id, x]));

export const CURRICULUM_STATS = {
  modules: MODULES.length,
  lessons: LESSONS.length,
  incidents: 20,
  capstones: CAPSTONES.length,
  assessments: ASSESSMENTS.length,
  drills: 4,
  hours: 100,
};

export const ALL_SKILLS = [...new Set([...MODULES.flatMap((m) => m.skills), ...EXTRA_CONTENT.flatMap((x) => x.skills)])].sort();
