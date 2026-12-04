import { INCIDENT_CATALOG } from '../content/incidents-catalog.js';
import { hashString, mulberry32, randInt } from './prng.js';

export const SIM_VERSION = 3;
export const SEED_TIME = Date.parse('2026-12-02T02:14:00Z');

const iso = (offsetMs = 0) => new Date(SEED_TIME + offsetMs).toISOString();
const mins = (n) => n * 60_000;
const hours = (n) => n * 3_600_000;

export const CLUSTER_DEFS = [
  {
    id: 'prod-use1',
    region: 'us-east-1',
    city: 'N. Virginia',
    env: 'production',
    provider: 'AWS',
    nodes: 8,
    version: 'v1.31.4',
    status: 'Healthy',
    apiLatency: 42,
    etcd: 'Healthy',
    scheduler: 'Healthy',
    controller: 'Healthy',
  },
  {
    id: 'prod-euw1',
    region: 'eu-west-1',
    city: 'Dublin',
    env: 'production',
    provider: 'AWS',
    nodes: 6,
    version: 'v1.31.4',
    status: 'Degraded',
    apiLatency: 58,
    etcd: 'Healthy',
    scheduler: 'Healthy',
    controller: 'Degraded',
  },
  {
    id: 'prod-apse1',
    region: 'ap-southeast-1',
    city: 'Singapore',
    env: 'production',
    provider: 'AWS',
    nodes: 5,
    version: 'v1.30.8',
    status: 'Degraded',
    apiLatency: 71,
    etcd: 'Healthy',
    scheduler: 'Healthy',
    controller: 'Healthy',
  },
  {
    id: 'staging-usw2',
    region: 'us-west-2',
    city: 'Oregon',
    env: 'staging',
    provider: 'AWS',
    nodes: 4,
    version: 'v1.31.4',
    status: 'Degraded',
    apiLatency: 35,
    etcd: 'Healthy',
    scheduler: 'Healthy',
    controller: 'Healthy',
  },
  {
    id: 'edge-gru',
    region: 'sa-east-1',
    city: 'São Paulo',
    env: 'edge',
    provider: 'AWS',
    nodes: 3,
    version: 'v1.30.8',
    status: 'Healthy',
    apiLatency: 96,
    etcd: 'Healthy',
    scheduler: 'Healthy',
    controller: 'Healthy',
  },
];

const NAMESPACES = [
  { name: 'default', team: 'Platform' },
  { name: 'kube-system', team: 'Platform' },
  { name: 'platform-system', team: 'Platform' },
  { name: 'observability', team: 'Data' },
  { name: 'cert-manager', team: 'Platform' },
  { name: 'ingress-nginx', team: 'Platform' },
  { name: 'checkout', team: 'Checkout' },
  { name: 'payments', team: 'Payments' },
  { name: 'search', team: 'Search' },
  { name: 'identity', team: 'Identity' },
  { name: 'growth', team: 'Growth' },
  { name: 'data', team: 'Data' },
  { name: 'edge', team: 'Platform' },
];

const TEAMS = [
  { name: 'Platform', handle: '@platform-oncall', color: '#C8F169' },
  { name: 'Checkout', handle: '@checkout-oncall', color: '#7CC7E8' },
  { name: 'Payments', handle: '@payments-oncall', color: '#F2B84B' },
  { name: 'Search', handle: '@search-oncall', color: '#9BC48A' },
  { name: 'Identity', handle: '@identity-oncall', color: '#9AA9B2' },
  { name: 'Growth', handle: '@growth-oncall', color: '#D9936A' },
  { name: 'Data', handle: '@data-oncall', color: '#FF6F61' },
];

const WORKLOAD_DEFS = [
  { name: 'checkout-api', ns: 'checkout', team: 'Checkout', image: 'vela/checkout-api', tag: 'v2.14.1', replicas: 6, ports: [8080], cpuReq: '250m', memReq: '256Mi', cpuLim: '500m', memLim: '512Mi', probe: '/healthz', service: true },
  { name: 'checkout-web', ns: 'checkout', team: 'Checkout', image: 'vela/checkout-web', tag: 'v4.8.0', replicas: 4, ports: [3000], cpuReq: '150m', memReq: '192Mi', cpuLim: '400m', memLim: '384Mi', probe: '/healthz', service: true },
  { name: 'payment-gateway', ns: 'payments', team: 'Payments', image: 'vela/payment-gateway', tag: 'v3.2.7', replicas: 5, ports: [9000], cpuReq: '300m', memReq: '384Mi', cpuLim: '800m', memLim: '768Mi', probe: '/health', service: true },
  { name: 'ledger-worker', ns: 'payments', team: 'Payments', image: 'vela/ledger-worker', tag: 'v1.19.3', replicas: 3, ports: [9090], cpuReq: '400m', memReq: '512Mi', cpuLim: '1', memLim: '1Gi', probe: '/healthz', service: false },
  { name: 'fraud-scorer', ns: 'payments', team: 'Payments', image: 'vela/fraud-scorer', tag: 'v2.6.1', replicas: 3, ports: [7000], cpuReq: '350m', memReq: '384Mi', cpuLim: '700m', memLim: '768Mi', probe: '/readyz', service: true },
  { name: 'search-api', ns: 'search', team: 'Search', image: 'vela/search-api', tag: 'v5.1.2', replicas: 4, ports: [8080], cpuReq: '300m', memReq: '512Mi', cpuLim: '800m', memLim: '1Gi', probe: '/healthz', service: true },
  { name: 'search-indexer', ns: 'search', team: 'Search', image: 'vela/search-indexer', tag: 'v3.8.0', replicas: 3, ports: [8080], cpuReq: '500m', memReq: '512Mi', cpuLim: '1', memLim: '1Gi', probe: '/healthz', service: false },
  { name: 'identity-api', ns: 'identity', team: 'Identity', image: 'vela/identity-api', tag: 'v2.21.0', replicas: 4, ports: [8080], cpuReq: '200m', memReq: '256Mi', cpuLim: '500m', memLim: '512Mi', probe: '/healthz', service: true },
  { name: 'session-cache', ns: 'identity', team: 'Identity', image: 'vela/session-cache', tag: 'v7.2.1', replicas: 3, ports: [6379], cpuReq: '250m', memReq: '1Gi', cpuLim: '500m', memLim: '2Gi', probe: '/healthz', service: true },
  { name: 'growth-experiments', ns: 'growth', team: 'Growth', image: 'vela/growth-experiments', tag: 'v1.9.4', replicas: 2, ports: [8080], cpuReq: '100m', memReq: '128Mi', cpuLim: '300m', memLim: '256Mi', probe: '/healthz', service: true },
  { name: 'email-dispatch', ns: 'growth', team: 'Growth', image: 'vela/email-dispatch', tag: 'v0.14.2', replicas: 2, ports: [8080], cpuReq: '100m', memReq: '128Mi', cpuLim: '250m', memLim: '256Mi', probe: '/healthz', service: false },
  { name: 'analytics-ingest', ns: 'data', team: 'Data', image: 'vela/analytics-ingest', tag: 'v4.0.6', replicas: 3, ports: [8080], cpuReq: '350m', memReq: '512Mi', cpuLim: '900m', memLim: '1Gi', probe: '/healthz', service: true },
  { name: 'edge-proxy', ns: 'edge', team: 'Platform', image: 'vela/edge-proxy', tag: 'v1.7.8', replicas: 2, ports: [8080], cpuReq: '150m', memReq: '192Mi', cpuLim: '400m', memLim: '384Mi', probe: '/healthz', service: true },
  { name: 'otel-collector', ns: 'observability', team: 'Data', image: 'vela/otel-collector', tag: 'v0.98.0', replicas: 2, ports: [4317], cpuReq: '200m', memReq: '256Mi', cpuLim: '500m', memLim: '512Mi', probe: '/healthz', service: false },
  { name: 'vela-operator', ns: 'platform-system', team: 'Platform', image: 'vela/vela-operator', tag: 'v0.9.2', replicas: 1, ports: [8080], cpuReq: '100m', memReq: '128Mi', cpuLim: '250m', memLim: '256Mi', probe: '/healthz', service: false },
  { name: 'cert-manager', ns: 'cert-manager', team: 'Platform', image: 'vela/cert-manager', tag: 'v1.15.3', replicas: 1, ports: [9402], cpuReq: '50m', memReq: '64Mi', cpuLim: '150m', memLim: '128Mi', probe: '/healthz', service: false },
  { name: 'ingress-nginx', ns: 'ingress-nginx', team: 'Platform', image: 'vela/ingress-nginx', tag: 'v1.11.2', replicas: 2, ports: [80, 443], cpuReq: '200m', memReq: '256Mi', cpuLim: '600m', memLim: '512Mi', probe: '/healthz', service: true },
  { name: 'prometheus', ns: 'observability', team: 'Data', image: 'vela/prometheus', tag: 'v2.53.1', replicas: 2, ports: [9090], cpuReq: '300m', memReq: '1Gi', cpuLim: '1', memLim: '2Gi', probe: '/-/ready', service: true },
];

const POD_STATES = ['Scheduled', 'Pulled', 'Created', 'Started'];

function digestFor(input) {
  const h = hashString(input).toString(16).padStart(8, '0');
  return `sha256:${(h + h + h + h + h + h + h + h).slice(0, 64)}`;
}

function podName(workload, idx, rng) {
  const hash = (hashString(`${workload.name}:${idx}`) >>> 0).toString(36).slice(0, 8);
  const suffix = ['x2k4p', 'm8q7r', 'v9n2c', 'h4s6d', 'p7w3j', 't5b8f'][idx % 6];
  return `${workload.name}-${hash}-${suffix}`;
}

function nodeName(cluster, idx) {
  const prefix = cluster.id === 'prod-use1' ? 'ip-10-42' : cluster.id === 'prod-euw1' ? 'ip-10-58' : cluster.id === 'prod-apse1' ? 'ip-10-72' : cluster.id === 'staging-usw2' ? 'ip-10-24' : 'ip-10-90';
  const region = cluster.region;
  return `${prefix}-${17 + idx}-${8 + idx}.${region}.compute.internal`;
}

function makeNode(cluster, idx, rng) {
  const isControl = idx < (cluster.env === 'production' ? 2 : 1);
  const id = `node-${cluster.id}-${idx + 1}`;
  const notReady = cluster.id === 'prod-apse1' && idx === 4;
  const disk = cluster.id === 'prod-euw1' && idx === 4;
  return {
    id,
    clusterId: cluster.id,
    name: nodeName(cluster, idx),
    role: isControl ? 'control-plane' : 'worker',
    status: notReady ? 'NotReady' : 'Ready',
    version: cluster.version,
    ageDays: randInt(rng, 40, 420),
    capacity: { cpu: 16, memory: 64, disk: 500, pods: 110 },
    allocatable: { cpu: isControl ? 14 : 15.5, memory: isControl ? 58 : 62, disk: 470, pods: 110 },
    requested: { cpu: 0, memory: 0 },
    used: { cpu: 0.18 + rng() * 0.45, memory: 0.22 + rng() * 0.42, disk: disk ? 0.93 : 0.28 + rng() * 0.3 },
    diskPressure: disk,
    memoryPressure: false,
    pidPressure: false,
    unschedulable: false,
    taints: isControl ? ['node-role.kubernetes.io/control-plane:NoSchedule'] : [],
    conditions: [
      { type: 'Ready', status: notReady ? 'False' : 'True', reason: notReady ? 'KubeletNotReady' : 'KubeletReady' },
      { type: 'MemoryPressure', status: 'False' },
      { type: 'DiskPressure', status: disk ? 'True' : 'False', reason: disk ? 'KubeletDiskPressure' : 'KubeletHasNoDiskPressure' },
      { type: 'PIDPressure', status: 'False' },
    ],
    labels: { 'kubernetes.io/os': 'linux', 'topology.kubernetes.io/region': cluster.region, 'node.kubernetes.io/instance-type': idx % 2 ? 'm6i.2xlarge' : 'm6i.xlarge' },
    pods: [],
    lastHeartbeat: iso(notReady ? -mins(8) : -mins(rng() < 0.8 ? 1 : 3)),
  };
}

function makeWorkload(def, cluster, idx, rng) {
  const id = `wl-${cluster.id}-${def.name}`;
  const env = cluster.env;
  const replicas = env === 'production' ? def.replicas : env === 'staging' ? Math.max(1, Math.round(def.replicas / 2)) : Math.max(1, def.replicas - 1);
  const revision = 3;
  const revisions = [1, 2, 3].map((n) => ({
    revision: n,
    image: `${def.image}:${n === 3 ? def.tag : `v${n}.0.${n}`}`,
    replicas: n === 1 ? replicas - 1 : replicas,
    templateHash: digestFor(`${id}:${n}`).slice(7, 17),
    changeCause: n === 3 ? `rollout: ${def.name} ${def.tag}` : n === 2 ? 'config: tune resources' : 'initial deploy',
    author: n === 1 ? 'platform-bot' : n === 2 ? 'maya.chen' : 'sam.rivera',
    at: iso(-hours(n === 3 ? 4 : n === 2 ? 26 : 168)),
    status: n === revision ? 'Current' : 'Superseded',
  }));
  return {
    id,
    clusterId: cluster.id,
    namespace: def.ns,
    name: def.name,
    kind: def.name === 'otel-collector' ? 'DaemonSet' : 'Deployment',
    team: def.team,
    image: def.image,
    imageTag: def.tag,
    digest: digestFor(`${def.image}:${def.tag}`),
    replicas,
    readyReplicas: replicas,
    availableReplicas: replicas,
    updatedReplicas: replicas,
    status: 'Available',
    revision,
    revisions,
    strategy: def.name === 'checkout-api' ? 'Canary' : 'RollingUpdate',
    ports: def.ports,
    service: def.service,
    serviceName: def.service ? def.name : null,
    labels: { app: def.name, 'app.kubernetes.io/name': def.name, team: def.team.toLowerCase(), 'app.kubernetes.io/part-of': 'vela-platform' },
    selector: { app: def.name },
    env: [
      { name: 'NODE_ENV', value: env === 'production' ? 'production' : env },
      { name: 'LOG_LEVEL', value: env === 'production' ? 'info' : 'debug' },
      { name: 'OTEL_EXPORTER_OTLP_ENDPOINT', value: 'http://otel-collector.observability:4317' },
      { name: def.name === 'checkout-api' ? 'CHECKOUT_MODE' : 'SERVICE_NAME', value: def.name === 'checkout-api' ? 'strict' : def.name },
    ],
    resources: {
      requests: { cpu: def.cpuReq, memory: def.memReq },
      limits: { cpu: def.cpuLim, memory: def.memLim },
    },
    probes: {
      liveness: { path: def.probe, port: def.ports[0], initialDelay: 15, period: 10, timeout: 2, failureThreshold: 3 },
      readiness: { path: def.probe, port: def.ports[0], initialDelay: 5, period: 5, timeout: 2, failureThreshold: 3 },
      startup: { path: def.probe, port: def.ports[0], initialDelay: 0, period: 5, timeout: 2, failureThreshold: 30 },
    },
    hpa: def.name === 'checkout-api' || def.name === 'search-api',
    hpaState: def.name === 'search-api' ? { min: 4, max: 20, current: 4, targetCPU: 65 } : { min: 3, max: 18, current: replicas, targetCPU: 65 },
    strategyState: { type: def.name === 'checkout-api' ? 'Canary' : 'RollingUpdate', canaryPercent: def.name === 'checkout-api' ? 25 : null, paused: false },
    createdAt: iso(-hours(randInt(rng, 200, 3000))),
    updatedAt: iso(-mins(randInt(rng, 8, 300))),
    changeFreeze: false,
    knownBadRevision: def.name === 'growth-experiments' ? 2 : null,
    knownGoodRevision: def.name === 'growth-experiments' ? 3 : null,
    serviceSelector: { app: def.name },
  };
}

function makePod(workload, cluster, idx, nodeId, rng, incidentFlags) {
  const name = podName(workload, idx, rng);
  const id = `pod-${cluster.id}-${workload.name}-${idx}`;
  let status = 'Running';
  let phase = 'Running';
  let ready = true;
  let node = nodeId;
  let restarts = randInt(rng, 0, 2);
  let reason = null;
  let containerState = 'running';
  let exitCode = 0;
  let probe = { lastResult: 'pass', consecutiveFailures: 0 };
  let lastTransition = iso(-mins(randInt(rng, 2, 120)));

  if (incidentFlags.crashloop && workload.name === 'checkout-api' && cluster.id === 'staging-usw2') {
    status = 'CrashLoopBackOff';
    phase = 'Running';
    ready = false;
    restarts = 6 + (idx % 3);
    reason = 'CrashLoopBackOff';
    containerState = 'waiting';
    exitCode = 1;
    probe = { lastResult: 'fail', consecutiveFailures: 9 };
  }
  if (incidentFlags.imagePull && workload.name === 'search-indexer' && cluster.id === 'prod-use1') {
    status = 'ImagePullBackOff';
    phase = 'Pending';
    ready = false;
    reason = 'ImagePullBackOff';
    containerState = 'waiting';
    probe = { lastResult: 'none', consecutiveFailures: 0 };
  }
  if (incidentFlags.pending && workload.name === 'payment-gateway' && cluster.id === 'prod-euw1') {
    status = 'Pending';
    phase = 'Pending';
    ready = false;
    node = null;
    reason = 'Unschedulable';
    containerState = 'waiting';
    probe = { lastResult: 'none', consecutiveFailures: 0 };
  }
  if (cluster.id === 'prod-apse1' && idx === 0 && workload.name === 'ledger-worker') {
    // Seeded but not the active incident: one old OOM event for the health view.
    restarts = 1;
  }

  const container = {
    name: workload.name,
    image: `${workload.image}:${workload.imageTag}`,
    state: containerState,
    ready,
    restartCount: restarts,
    startedAt: containerState === 'running' ? iso(-mins(randInt(rng, 2, 90))) : null,
    finishedAt: containerState !== 'running' ? iso(-mins(randInt(rng, 1, 10))) : null,
    lastState: restarts > 0 ? { terminated: { reason: 'Error', exitCode, finishedAt: iso(-mins(randInt(rng, 1, 40))) } } : null,
    exitCode,
    reason,
    ports: workload.ports,
    resources: workload.resources,
    probe: { ...workload.probes.readiness, ...probe },
  };

  return {
    id,
    name,
    clusterId: cluster.id,
    namespace: workload.namespace,
    workloadId: workload.id,
    workloadName: workload.name,
    nodeId: node,
    nodeName: node ? null : null,
    status,
    phase,
    ready,
    restarts,
    reason,
    ip: node ? `10.${20 + (cluster.id.length % 10)}.${idx + 1}.${(hashString(name) % 200) + 20}` : null,
    ageMinutes: randInt(rng, 3, 2400),
    startedAt: iso(-mins(randInt(rng, 3, 2400))),
    lastTransition,
    labels: { app: workload.name, podTemplateHash: digestFor(id).slice(7, 17) },
    containers: [container],
    owner: workload.kind === 'DaemonSet' ? 'DaemonSet' : 'ReplicaSet',
    health: {
      probes: [
        { type: 'liveness', ...workload.probes.liveness, lastResult: probe.lastResult, consecutiveFailures: probe.consecutiveFailures },
        { type: 'readiness', ...workload.probes.readiness, lastResult: probe.lastResult, consecutiveFailures: probe.consecutiveFailures },
        { type: 'startup', ...workload.probes.startup, lastResult: probe.lastResult, consecutiveFailures: probe.consecutiveFailures },
      ],
      oomKilled: 0,
      lastExitCode: exitCode,
      lastRestartAt: restarts ? iso(-mins(randInt(rng, 2, 50))) : null,
    },
  };
}

function logLines(workload, pod, cluster, incidentFlags) {
  const rng = mulberry32(hashString(`${pod.id}:logs`));
  if (pod.status === 'ImagePullBackOff' || pod.status === 'Pending') return [];
  const levels = ['info', 'info', 'info', 'debug', 'warn'];
  const messages = [
    `GET /v1/health 200 ${randInt(rng, 2, 9)}ms`,
    `POST /v1/${workload.name === 'checkout-api' ? 'checkout' : 'process'} 200 ${randInt(rng, 12, 80)}ms`,
    `cache hit ratio ${(0.82 + rng() * 0.15).toFixed(2)}`,
    `otel export ok spans=${randInt(rng, 4, 40)}`,
    `request completed status=200 duration=${randInt(rng, 8, 140)}ms`,
    `connection pool active=${randInt(rng, 2, 18)} idle=${randInt(rng, 1, 8)}`,
    `GET /v1/${workload.name} 200 ${randInt(rng, 10, 60)}ms`,
  ];
  if (pod.status === 'CrashLoopBackOff') {
    return Array.from({ length: 7 }, (_, i) => ({
      id: `${pod.id}-log-${i}`,
      podId: pod.id,
      workloadId: workload.id,
      clusterId: cluster.id,
      namespace: workload.namespace,
      service: workload.name,
      ts: iso(-mins(12 - i)),
      level: i < 2 ? 'info' : 'error',
      stream: i < 2 ? 'stdout' : 'stderr',
      message:
        i === 6
          ? 'FATAL: invalid configuration: CHECKOUT_MODE must be one of strict|lenient, got "production-ish"'
          : i === 5
            ? 'error: config validation failed: unknown mode "production-ish"'
            : i === 2
              ? 'starting checkout-api v2.14.1 (node 20.11.1)'
              : `fatal: process exited with code 1 after ${randInt(rng, 1, 4)}s`,
      fields: { trace_id: digestFor(`${pod.id}:${i}`).slice(7, 15), request_id: `req_${hashString(pod.id + i).toString(36)}` },
      previous: true,
    }));
  }
  return Array.from({ length: 9 }, (_, i) => ({
    id: `${pod.id}-log-${i}`,
    podId: pod.id,
    workloadId: workload.id,
    clusterId: cluster.id,
    namespace: workload.namespace,
    service: workload.name,
    ts: iso(-mins(54 - i * 6)),
    level: levels[Math.floor(rng() * levels.length)],
    stream: 'stdout',
    message: messages[Math.floor(rng() * messages.length)],
    fields: {
      trace_id: digestFor(`${pod.id}:${i}`).slice(7, 15),
      request_id: `req_${hashString(pod.id + i).toString(36)}`,
      duration_ms: randInt(rng, 4, 220),
    },
    previous: false,
  }));
}

function makeRevisionsForIncident(workloads) {
  const growth = workloads.find((w) => w.name === 'growth-experiments' && w.clusterId === 'prod-euw1');
  if (growth) {
    growth.revisions = [
      { revision: 1, image: 'vela/growth-experiments:v1.9.1', replicas: 2, templateHash: 'a1b2c3d4e5', changeCause: 'initial deploy', author: 'platform-bot', at: iso(-hours(240)), status: 'Superseded' },
      { revision: 2, image: 'vela/growth-experiments:v1.9.3', replicas: 2, templateHash: 'f6e7d8c9b0', changeCause: 'hotfix: experiment allocation', author: 'sam.rivera', at: iso(-hours(48)), status: 'Superseded' },
      { revision: 3, image: 'vela/growth-experiments:v1.9.4', replicas: 2, templateHash: '0a1b2c3d4e', changeCause: 'rollout: growth-experiments v1.9.4', author: 'maya.chen', at: iso(-hours(5)), status: 'Superseded' },
      { revision: 4, image: 'vela/growth-experiments:v1.9.2', replicas: 2, templateHash: '9988776655', changeCause: 'rollback: revert to v1.9.2', author: 'sam.rivera', at: iso(-hours(2)), status: 'Current' },
    ];
    growth.revision = 4;
    growth.knownGoodRevision = 3;
    growth.knownBadRevision = 4;
  }
}

export function createInitialState() {
  const rng = mulberry32(20261202);
  const clusters = [];
  const nodes = [];
  const namespaces = [];
  const workloads = [];
  const pods = [];
  const services = [];
  const images = [];
  const events = [];
  const alerts = [];
  const logs = {};
  const auditLogs = [];

  const incidentFlags = { crashloop: true, imagePull: true, pending: true };

  for (const def of CLUSTER_DEFS) {
    const cluster = {
      ...def,
      id: def.id,
      name: def.id,
      backupPolicyId: `bp-${def.id}-etcd`,
      lastEtcdSnapshot: iso(def.id === 'prod-euw1' ? -hours(26) : -mins(randInt(rng, 12, 180))),
      rpoMinutes: 60,
      rtoMinutes: 240,
      createdAt: iso(-hours(4200)),
      labels: { region: def.region, environment: def.env, provider: def.provider },
      namespaces: NAMESPACES.map((n) => n.name),
      conditions: [
        { type: 'ControlPlaneHealthy', status: def.status === 'Degraded' ? 'False' : 'True' },
        { type: 'EtcdQuorum', status: 'True' },
        { type: 'NodeReady', status: def.status === 'Degraded' ? 'False' : 'True' },
      ],
      nodeIds: [],
    };
    clusters.push(cluster);

    for (let i = 0; i < def.nodes; i += 1) {
      const node = makeNode(cluster, i, rng);
      node.name = node.name;
      nodes.push(node);
      cluster.nodeIds.push(node.id);
    }

    for (const n of NAMESPACES) {
      namespaces.push({
        id: `ns-${def.id}-${n.name}`,
        clusterId: def.id,
        name: n.name,
        team: n.team,
        labels: { 'kubernetes.io/metadata.name': n.name, team: n.team.toLowerCase() },
        quota: { cpu: n.name === 'payments' ? 24 : 16, memory: n.name === 'payments' ? 48 : 32, pods: 40 },
        used: { cpu: 0, memory: 0, pods: 0 },
        status: 'Active',
      });
    }
  }

  for (const def of WORKLOAD_DEFS) {
    for (const cluster of CLUSTER_DEFS) {
      const include =
        cluster.env === 'production' ||
        (cluster.env === 'staging' && !['edge-proxy', 'cert-manager'].includes(def.name)) ||
        (cluster.env === 'edge' && ['edge-proxy', 'ingress-nginx', 'otel-collector'].includes(def.name));
      if (!include) continue;
      const wl = makeWorkload(def, cluster, workloads.length, rng);
      const workerNodes = nodes.filter((n) => n.clusterId === cluster.id && n.role === 'worker');
      const controlNodes = nodes.filter((n) => n.clusterId === cluster.id && n.role === 'control-plane');
      const assignmentPool = wl.kind === 'DaemonSet' ? [...workerNodes, ...controlNodes] : workerNodes;
      for (let i = 0; i < wl.replicas; i += 1) {
        const node = assignmentPool[(i + workloads.length) % assignmentPool.length];
        const pod = makePod(wl, cluster, i, node.id, rng, incidentFlags);
        pod.nodeName = node.name;
        const container = pod.containers[0];
        const cpuReq = Number.parseFloat(String(wl.resources.requests.cpu).replace('m', '')) / (String(wl.resources.requests.cpu).includes('m') ? 1000 : 1);
        const memReq = Number.parseFloat(String(wl.resources.requests.memory).replace('Gi', '').replace('Mi', '')) / (String(wl.resources.requests.memory).includes('Gi') ? 1 : 1024);
        node.requested.cpu += cpuReq * 1000;
        node.requested.memory += memReq * 1024;
        node.pods.push(pod.id);
        node.used.cpu = Math.min(0.98, (node.requested.cpu / 1000 / node.allocatable.cpu) + 0.12 + rng() * 0.18);
        node.used.memory = Math.min(0.98, (node.requested.memory / 1024 / node.allocatable.memory) + 0.1 + rng() * 0.2);
        pods.push(pod);
        wl.readyReplicas = wl.readyReplicas;
        if (!pod.ready) wl.readyReplicas = Math.max(0, wl.readyReplicas - 1);
        if (pod.status === 'CrashLoopBackOff') wl.status = 'CrashLoopBackOff';
        else if (pod.status === 'ImagePullBackOff') wl.status = 'ImagePullBackOff';
        else if (pod.status === 'Pending' && wl.status === 'Available') wl.status = 'Pending';
        wl.availableReplicas = wl.readyReplicas;
        logs[pod.id] = logLines(wl, pod, cluster, incidentFlags);
        if (pod.restarts > 0) {
          pod.health.oomKilled = pod.restarts > 4 ? 2 : 0;
        }
        if (i < 2) {
          for (const state of POD_STATES) {
            events.push({
              id: `evt-${pod.id}-${state}`,
              ts: iso(-mins(randInt(rng, 2, 240))),
              type: 'Normal',
              reason: state,
              message: `${state === 'Scheduled' ? `Successfully assigned ${wl.namespace}/${pod.name} to ${node.name}` : `${node.name} ${state.toLowerCase()} ${container.name}`}`,
              clusterId: cluster.id,
              namespace: wl.namespace,
              workloadId: wl.id,
              podId: pod.id,
              severity: 'info',
            });
          }
        }
      }
      workloads.push(wl);

      for (const ns of namespaces.filter((n) => n.clusterId === cluster.id && n.name === wl.namespace)) {
        ns.used.pods += wl.replicas;
        ns.used.cpu += Number.parseFloat(String(wl.resources.requests.cpu).replace('m', '')) * wl.replicas;
        ns.used.memory += Number.parseFloat(String(wl.resources.requests.memory).replace('Gi', '1024').replace('Mi', '')) * wl.replicas;
      }

      if (wl.service) {
        services.push({
          id: `svc-${cluster.id}-${wl.name}`,
          clusterId: cluster.id,
          namespace: wl.namespace,
          name: wl.name,
          type: 'ClusterIP',
          selector: { ...wl.serviceSelector },
          ports: wl.ports.map((p, i) => ({ port: p, targetPort: p, protocol: 'TCP', name: i === 0 ? 'http' : `port-${i}` })),
          endpoints: pods.filter((p) => p.workloadId === wl.id && p.ready).map((p) => `${p.ip}:${p.ports || wl.ports[0]}`),
          status: 'Healthy',
        });
      }

      if (!images.some((img) => img.repo === wl.image && img.tag === wl.imageTag)) {
        const severity = wl.name === 'identity-api' ? 'high' : wl.name === 'edge-proxy' ? 'medium' : wl.name === 'checkout-api' ? 'low' : 'clean';
        images.push({
          id: `img-${wl.image.replace('/', '-')}-${wl.imageTag}`,
          repo: wl.image,
          tag: wl.imageTag,
          digest: wl.digest,
          size: 80_000_000 + (hashString(wl.image) % 260) * 1_000_000,
          layers: Array.from({ length: 5 + (hashString(wl.name) % 4) }, (_, i) => ({
            digest: digestFor(`${wl.name}:layer:${i}`),
            size: 2_000_000 + ((hashString(`${wl.name}:${i}`) % 60) * 1_000_000),
            instruction: ['FROM node:20-alpine', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm ci --omit=dev', 'COPY . .', 'USER node', 'CMD ["node", "server.js"]'][i % 7],
          })),
          builtAt: iso(-hours(randInt(rng, 2, 200))),
          pulled: randInt(rng, 40, 4400),
          team: wl.team,
          severity,
          scanStatus: severity === 'clean' ? 'Clean' : `${severity[0].toUpperCase()}${severity.slice(1)} findings`,
          findings:
            severity === 'high'
              ? [{ id: 'CVE-2026-3181', severity: 'Critical', package: 'libssl3', installed: '3.1.4-r0', fixed: '3.1.5-r0', title: 'Remote code execution in TLS renegotiation' }]
              : severity === 'medium'
                ? [{ id: 'CVE-2026-1042', severity: 'Medium', package: 'zlib', installed: '1.2.13-r1', fixed: '1.2.13-r2', title: 'Out-of-bounds read in gzip header parsing' }]
                : [],
          deployable: true,
        });
      }
    }
  }

  makeRevisionsForIncident(workloads);

  // Keep the three seed-active incidents internally consistent with their
  // content. The pods were already placed in the failure states above; these
  // fields are what the learner actually changes.
  const stagingCheckout = workloads.find((w) => w.clusterId === 'staging-usw2' && w.name === 'checkout-api');
  if (stagingCheckout) {
    stagingCheckout.env = stagingCheckout.env.map((e) => (e.name === 'CHECKOUT_MODE' ? { ...e, value: 'production-ish' } : e));
  }
  const prodSearch = workloads.find((w) => w.clusterId === 'prod-use1' && w.name === 'search-indexer');
  if (prodSearch) {
    prodSearch.imageTag = 'v3.8.0-typo';
    prodSearch.digest = 'sha256:' + 'deadbeef'.repeat(8);
    for (const pod of pods.filter((p) => p.workloadId === prodSearch.id)) {
      pod.containers[0].image = `${prodSearch.image}:${prodSearch.imageTag}`;
    }
  }
  const euPayment = workloads.find((w) => w.clusterId === 'prod-euw1' && w.name === 'payment-gateway');
  if (euPayment) {
    euPayment.resources.requests = { cpu: '8', memory: '32Gi' };
  }

  // The image-pull incident also needs the registry metadata to agree with the
  // Deployment, otherwise the Registry view would show the tag as clean.
  const searchImage = images.find((i) => i.repo === 'vela/search-indexer');
  if (searchImage) {
    searchImage.tag = 'v3.8.0-typo';
    searchImage.digest = prodSearch?.digest || searchImage.digest;
    searchImage.severity = 'unknown';
    searchImage.scanStatus = 'Tag not found';
  }

  for (const cluster of clusters) {
    const worker = nodes.find((n) => n.clusterId === cluster.id && n.role === 'worker');
    if (worker) {
      events.push({
        id: `evt-node-${cluster.id}`,
        ts: iso(-mins(randInt(rng, 4, 60))),
        type: cluster.status === 'Degraded' ? 'Warning' : 'Normal',
        reason: cluster.status === 'Degraded' ? 'NodeNotReady' : 'NodeReady',
        message: cluster.status === 'Degraded' ? `${worker.name} status is NotReady` : `${worker.name} is ready`,
        clusterId: cluster.id,
        namespace: 'kube-system',
        severity: cluster.status === 'Degraded' ? 'warn' : 'info',
      });
    }
  }

  const incidentStatus = {
    'inc-01': 'active',
    'inc-02': 'active',
    'inc-03': 'active',
  };
  const incidents = INCIDENT_CATALOG.map((meta, idx) => ({
    ...meta,
    status: incidentStatus[meta.id] || 'available',
    phase: incidentStatus[meta.id] ? 'Investigating' : 'Queued',
    startedAt: incidentStatus[meta.id] ? iso(-mins(18 + idx * 7)) : null,
    acknowledgedAt: incidentStatus[meta.id] ? iso(-mins(12 + idx * 5)) : null,
    resolvedAt: null,
    owner: incidentStatus[meta.id] ? 'Maya Chen' : null,
    checks: [],
    notes: [],
    timeline: incidentStatus[meta.id]
      ? [
          { ts: iso(-mins(25 + idx * 6)), type: 'alert', text: 'Alert fired' },
          { ts: iso(-mins(18 + idx * 5)), type: 'ack', text: 'Acknowledged by on-call' },
          { ts: iso(-mins(12 + idx * 4)), type: 'investigate', text: 'Investigation started' },
        ]
      : [],
  }));

  alerts.push(
    { id: 'alert-1', title: 'checkout-api crashlooping (staging)', severity: 2, source: 'kubelet', status: 'firing', startedAt: iso(-mins(32)), acknowledged: true, silencedUntil: null, clusterId: 'staging-usw2', incidentId: 'inc-01', service: 'checkout-api' },
    { id: 'alert-2', title: 'ImagePullBackOff: search-indexer', severity: 2, source: 'kubelet', status: 'firing', startedAt: iso(-mins(24)), acknowledged: false, silencedUntil: null, clusterId: 'prod-use1', incidentId: 'inc-02', service: 'search-indexer' },
    { id: 'alert-3', title: 'payment-gateway unschedulable in eu-west-1', severity: 2, source: 'scheduler', status: 'firing', startedAt: iso(-mins(19)), acknowledged: false, silencedUntil: null, clusterId: 'prod-euw1', incidentId: 'inc-03', service: 'payment-gateway' },
    { id: 'alert-4', title: 'NodeNotReady: prod-apse1 node 5', severity: 3, source: 'node-exporter', status: 'firing', startedAt: iso(-mins(46)), acknowledged: false, silencedUntil: null, clusterId: 'prod-apse1', incidentId: null, service: 'node' },
    { id: 'alert-5', title: 'Backup age above policy: prod-euw1 etcd', severity: 3, source: 'backup-controller', status: 'firing', startedAt: iso(-hours(3)), acknowledged: false, silencedUntil: null, clusterId: 'prod-euw1', incidentId: 'inc-13', service: 'platform' },
    { id: 'alert-6', title: 'SLO burn: checkout-api error budget', severity: 3, source: 'slo-engine', status: 'firing', startedAt: iso(-mins(9)), acknowledged: false, silencedUntil: null, clusterId: 'prod-use1', incidentId: 'inc-04', service: 'checkout-api' },
    { id: 'alert-7', title: 'Rollout paused: checkout-api canary', severity: 3, source: 'argo-rollouts', status: 'resolved', startedAt: iso(-hours(4)), acknowledged: true, silencedUntil: null, clusterId: 'prod-use1', incidentId: 'inc-10', service: 'checkout-api' }
  );

  events.push(
    ...alerts.filter((a) => a.status === 'firing').map((a) => ({
      id: `evt-${a.id}`,
      ts: a.startedAt,
      type: 'Warning',
      reason: 'AlertFiring',
      message: a.title,
      clusterId: a.clusterId,
      namespace: 'observability',
      workloadId: null,
      podId: null,
      severity: 'warn',
    }))
  );

  const policies = [];
  const runs = [];
  const restorePoints = [];
  for (const cluster of clusters) {
    for (const dataClass of ['etcd', 'pvc', 'registry', 'config']) {
      const lastSuccess = cluster.id === 'prod-euw1' && dataClass === 'etcd' ? iso(-hours(26)) : iso(-mins(randInt(rng, 20, 240)));
      const failed = cluster.id === 'prod-euw1' && dataClass === 'etcd';
      policies.push({
        id: `bp-${cluster.id}-${dataClass}`,
        clusterId: cluster.id,
        dataClass,
        schedule: dataClass === 'etcd' ? '0 */6 * * *' : dataClass === 'config' ? '0 * * * *' : '0 2 * * *',
        retentionDays: dataClass === 'pvc' ? 14 : 30,
        target: `s3://vela-backups/${cluster.id}/${dataClass}`,
        encrypted: true,
        immutable: dataClass !== 'config',
        status: failed ? 'Warning' : 'Healthy',
        lastRunAt: iso(failed ? -hours(26) : -mins(randInt(rng, 10, 200))),
        lastSuccessAt: lastSuccess,
        nextRunAt: iso(hours(4)),
        scope: dataClass === 'pvc' ? ['payments', 'checkout', 'data'] : ['*'],
      });
    }
  }

  for (let i = 0; i < 28; i += 1) {
    const policy = policies[i % policies.length];
    const failed = i === 2 || i === 11;
    runs.push({
      id: `run-${String(i + 1).padStart(3, '0')}`,
      policyId: policy.id,
      clusterId: policy.clusterId,
      dataClass: policy.dataClass,
      status: failed ? 'Failed' : i === 7 ? 'Partial' : 'Succeeded',
      startedAt: iso(-hours(randInt(rng, 1, 40))),
      durationSec: randInt(rng, 20, 420),
      sizeBytes: randInt(rng, 80, 8400) * 1_000_000,
      checksum: digestFor(`run-${i}`).slice(0, 18),
      verified: !failed && i % 3 !== 0,
      error: failed ? (i === 2 ? 'etcd snapshot upload timed out after 300s' : 'PVC snapshot driver returned NotFound') : null,
    });
  }
  for (let i = 0; i < 18; i += 1) {
    const cluster = clusters[i % clusters.length];
    restorePoints.push({
      id: `rp-${String(i + 1).padStart(3, '0')}`,
      clusterId: cluster.id,
      dataClass: ['etcd', 'pvc', 'registry', 'config'][i % 4],
      scope: i % 4 === 1 ? ['payments', 'checkout'] : ['*'],
      createdAt: iso(-hours(randInt(rng, 1, 60))),
      sizeBytes: randInt(rng, 120, 9200) * 1_000_000,
      checksum: digestFor(`rp-${i}`).slice(0, 18),
      verified: i % 4 !== 0,
      immutable: i % 4 !== 3,
      restoreDrill: i % 5 === 0 ? 'Passed' : i % 7 === 0 ? 'Never run' : 'Not run',
      status: 'Available',
    });
  }

  const restores = [
    { id: 'restore-001', restorePointId: 'rp-004', target: 'staging-usw2 / data', status: 'Succeeded', startedAt: iso(-hours(30)), durationSec: 184, requestedBy: 'maya.chen', verification: 'Passed' },
    { id: 'restore-002', restorePointId: 'rp-008', target: 'prod-euw1 / payments', status: 'Partially failed', startedAt: iso(-hours(52)), durationSec: 421, requestedBy: 'sam.rivera', verification: 'Checksum mismatch on 2 objects' },
    { id: 'restore-003', restorePointId: 'rp-012', target: 'staging-usw2 / checkout', status: 'Succeeded', startedAt: iso(-hours(72)), durationSec: 96, requestedBy: 'maya.chen', verification: 'Passed' },
  ];

  const drills = [
    { id: 'drill-001', name: 'Restore a namespace from PVC snapshot', status: 'Passed', ranAt: iso(-hours(80)), rpoMinutes: 18, rtoMinutes: 42, score: 92 },
    { id: 'drill-002', name: 'etcd control-plane recovery', status: 'Scheduled', ranAt: null, rpoMinutes: null, rtoMinutes: null, score: null },
    { id: 'drill-003', name: 'Region failover tabletop', status: 'Never run', ranAt: null, rpoMinutes: null, rtoMinutes: null, score: null },
  ];

  const slos = [
    { id: 'slo-checkout', service: 'checkout-api', namespace: 'checkout', objective: 0.999, current: 0.982, errorRate: 0.018, p99: 312, rps: 1840, budgetMinutes: 43, burnRate: 4.2, window: '30d', status: 'At risk' },
    { id: 'slo-payments', service: 'payment-gateway', namespace: 'payments', objective: 0.9995, current: 0.997, errorRate: 0.003, p99: 228, rps: 920, budgetMinutes: 214, burnRate: 1.6, window: '30d', status: 'Healthy' },
    { id: 'slo-search', service: 'search-api', namespace: 'search', objective: 0.999, current: 0.998, errorRate: 0.002, p99: 186, rps: 2400, budgetMinutes: 388, burnRate: 0.8, window: '30d', status: 'Healthy' },
    { id: 'slo-identity', service: 'identity-api', namespace: 'identity', objective: 0.9995, current: 0.996, errorRate: 0.004, p99: 142, rps: 1120, budgetMinutes: 128, burnRate: 2.1, window: '30d', status: 'At risk' },
    { id: 'slo-analytics', service: 'analytics-ingest', namespace: 'data', objective: 0.995, current: 0.994, errorRate: 0.006, p99: 420, rps: 680, budgetMinutes: 330, burnRate: 1.2, window: '30d', status: 'Healthy' },
    { id: 'slo-edge', service: 'edge-proxy', namespace: 'edge', objective: 0.999, current: 0.991, errorRate: 0.009, p99: 280, rps: 3400, budgetMinutes: 72, burnRate: 3.4, window: '30d', status: 'At risk' },
  ];

  const rollouts = [
    {
      id: 'roll-001',
      service: 'checkout-api',
      workloadId: 'wl-prod-use1-checkout-api',
      strategy: 'Canary',
      status: 'Paused',
      startedBy: 'sam.rivera',
      startedAt: iso(-hours(4)),
      currentStep: 1,
      canaryPercent: 25,
      steps: [10, 25, 50, 100],
      targetRevision: 4,
      currentRevision: 3,
      regions: ['prod-use1'],
      reason: 'Canary error rate 2.8x baseline; waiting on a rollback decision.',
      podsCreated: 4,
    },
    {
      id: 'roll-002',
      service: 'search-indexer',
      workloadId: 'wl-prod-euw1-search-indexer',
      strategy: 'RollingUpdate',
      status: 'Failed',
      startedBy: 'platform-bot',
      startedAt: iso(-hours(2)),
      currentStep: 1,
      steps: [100],
      targetRevision: 3,
      currentRevision: 2,
      regions: ['prod-euw1'],
      reason: 'ImagePullBackOff on new ReplicaSet.',
      podsCreated: 2,
    },
    {
      id: 'roll-003',
      service: 'identity-api',
      workloadId: 'wl-prod-use1-identity-api',
      strategy: 'RollingUpdate',
      status: 'Succeeded',
      startedBy: 'maya.chen',
      startedAt: iso(-hours(18)),
      currentStep: 1,
      steps: [100],
      targetRevision: 3,
      currentRevision: 3,
      regions: ['prod-use1', 'prod-euw1'],
      reason: 'Completed cleanly in 4m 12s.',
      podsCreated: 8,
    },
    {
      id: 'roll-004',
      service: 'analytics-ingest',
      workloadId: 'wl-staging-usw2-analytics-ingest',
      strategy: 'RollingUpdate',
      status: 'Succeeded',
      startedBy: 'data-bot',
      startedAt: iso(-hours(26)),
      currentStep: 1,
      steps: [100],
      targetRevision: 3,
      currentRevision: 3,
      regions: ['staging-usw2'],
      reason: 'Completed cleanly.',
      podsCreated: 2,
    },
  ];

  const changeFreezes = [
    { id: 'freeze-001', name: 'Holiday change freeze', startsAt: iso(hours(72)), endsAt: iso(hours(120)), active: false, scope: 'all production' },
    { id: 'freeze-002', name: 'Payments month-end freeze', startsAt: iso(hours(8)), endsAt: iso(hours(20)), active: false, scope: 'payments' },
  ];

  auditLogs.push(
    { id: 'audit-1', ts: iso(-hours(4)), actor: 'sam.rivera', action: 'rollout.pause', target: 'checkout-api / prod-use1', detail: 'Paused canary at 25%' },
    { id: 'audit-2', ts: iso(-hours(6)), actor: 'maya.chen', action: 'backup.verify', target: 'rp-004', detail: 'Checksum verification passed' },
    { id: 'audit-3', ts: iso(-hours(26)), actor: 'system', action: 'backup.failed', target: 'prod-euw1 / etcd', detail: 'Snapshot upload timed out' },
    { id: 'audit-4', ts: iso(-hours(18)), actor: 'maya.chen', action: 'rollout.complete', target: 'identity-api', detail: 'Completed in 4m 12s' }
  );

  return {
    version: SIM_VERSION,
    clock: iso(0),
    seedTime: iso(0),
    tick: 0,
    paused: false,
    activeClusterId: 'prod-use1',
    activeNamespace: 'all',
    timeRange: '1h',
    incidentFlags,
    clusters,
    nodes,
    namespaces,
    workloads,
    pods,
    services,
    images,
    configMaps: [],
    networkPolicies: [],
    certificates: [],
    incidents,
    alerts,
    events,
    logs,
    slos,
    rollouts,
    teams: TEAMS,
    backups: { policies, runs, restorePoints, restores, drills },
    changeFreezes,
    auditLogs,
    failover: { active: false, from: null, to: [] },
    gameDays: [],
    docker: {
      images: ['nginx:1.27', 'alpine:3.20', 'vela/demo-api:1.0', 'redis:7.2-alpine'],
      containers: [
        { id: 'c1a7f0d2e9b4', name: 'vela-demo-api', image: 'vela/demo-api:1.0', status: 'Up 2 hours', ports: '0.0.0.0:8080->8080/tcp', created: '2 hours ago', health: 'healthy', exitCode: 0 },
        { id: 'b8c2e4f6a1d3', name: 'redis-cache', image: 'redis:7.2-alpine', status: 'Up 2 hours', ports: '6379/tcp', created: '2 hours ago', health: 'healthy', exitCode: 0 },
      ],
    },
    lastBackupAt: iso(-mins(42)),
    toasts: [],
  };
}

export function createFreshState() {
  return createInitialState();
}
