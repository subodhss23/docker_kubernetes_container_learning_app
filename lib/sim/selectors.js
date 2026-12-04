import { hashString, mulberry32, noiseAt } from './prng.js';

export const RANGE_POINTS = { '15m': 15, '1h': 30, '6h': 36, '24h': 48, '7d': 56 };
export const RANGE_MS = { '15m': 900_000, '1h': 3_600_000, '6h': 21_600_000, '24h': 86_400_000, '7d': 604_800_000 };

export function clusterById(state, id) {
  return state?.clusters?.find((c) => c.id === id);
}

export function nodeById(state, id) {
  return state?.nodes?.find((n) => n.id === id);
}

export function workloadById(state, id) {
  return state?.workloads?.find((w) => w.id === id);
}

export function workloadsFor(state, { clusterId, namespace } = {}) {
  return (state?.workloads || []).filter((w) => (!clusterId || w.clusterId === clusterId) && (!namespace || namespace === 'all' || w.namespace === namespace));
}

export function podsFor(state, { clusterId, namespace, workloadId, ready } = {}) {
  return (state?.pods || []).filter(
    (p) =>
      (!clusterId || p.clusterId === clusterId) &&
      (!namespace || namespace === 'all' || p.namespace === namespace) &&
      (!workloadId || p.workloadId === workloadId) &&
      (ready === undefined || p.ready === ready)
  );
}

export function incidentById(state, id) {
  return state?.incidents?.find((i) => i.id === id);
}

export function activeIncidents(state) {
  return (state?.incidents || []).filter((i) => i.status === 'active').sort((a, b) => a.severity - b.severity);
}

export function alertById(state, id) {
  return state?.alerts?.find((a) => a.id === id);
}

export function seriesFor(state, { metric = 'rps', clusterId, service, range = state.timeRange || '1h', points } = {}) {
  const n = points || RANGE_POINTS[range] || 30;
  const end = Date.parse(state.clock);
  const span = RANGE_MS[range] || 3_600_000;
  const step = span / (n - 1);
  const seed = `${metric}:${clusterId || 'all'}:${service || 'all'}`;
  const clusters = clusterId ? state.clusters.filter((c) => c.id === clusterId) : state.clusters;
  const active = state.incidents.filter((i) => i.status === 'active' && (!clusterId || i.clusterId === clusterId));
  const wls = state.workloads.filter((w) => (!clusterId || w.clusterId === clusterId) && (!service || w.name === service));
  const totalPods = state.pods.filter((p) => (!clusterId || p.clusterId === clusterId) && (!service || p.workloadName === service));
  const readyPods = totalPods.filter((p) => p.ready).length;
  let base = 0;
  if (metric === 'rps') base = totalPods.length * 8 + 180;
  if (metric === 'errors') base = active.length * 0.55 + 0.12;
  if (metric === 'p99') base = 120 + active.length * 55 + (totalPods.length % 7) * 4;
  if (metric === 'p50') base = 42 + active.length * 9;
  if (metric === 'p95') base = 88 + active.length * 28;
  if (metric === 'cpu') base = (clusters.reduce((a, c) => a + c.nodes, 0) ? 0.34 : 0.3) + active.length * 0.03;
  if (metric === 'memory') base = 0.41 + active.length * 0.025;
  if (metric === 'restarts') base = totalPods.length ? (totalPods.reduce((a, p) => a + p.restarts, 0) / totalPods.length) : 0;
  if (metric === 'logVolume') base = totalPods.length * 1.8 + active.length * 2.2;
  if (metric === 'backupSize') base = 840 + (state.backups?.restorePoints?.length || 0) * 12;
  if (metric === 'availability') base = readyPods / Math.max(1, totalPods.length);
  if (metric === 'errorBudget') base = 0.62 - active.length * 0.11;

  const incidentFactor = active.length ? 1 : 0.72;
  const rng = mulberry32(hashString(seed));
  return Array.from({ length: n }, (_, i) => {
    const t = end - span + i * step;
    const wave = Math.sin((i / Math.max(1, n - 1)) * Math.PI * 2 + (hashString(seed) % 10)) * 0.06;
    const noise = noiseAt(seed, i + state.tick, 0.035);
    const spike = i > n * 0.62 && active.length ? Math.min(0.35, (i - n * 0.62) / n) : 0;
    let v = base * (1 + wave + noise + spike * incidentFactor);
    if (metric === 'errors') v = Math.max(0.01, v);
    if (['cpu', 'memory', 'availability', 'errorBudget'].includes(metric)) v = Math.min(1, Math.max(0.01, v));
    if (metric === 'p99' || metric === 'p95' || metric === 'p50') v = Math.max(8, v);
    if (metric === 'restarts') v = Math.max(0, v);
    return { t, v: Number(v.toFixed(4)) };
  });
}

export function multiSeriesFor(state, { metrics = ['rps'], range } = {}) {
  return metrics.map((metric) => ({ id: metric, label: metric, data: seriesFor(state, { metric, range }) }));
}

export function kpis(state) {
  const pods = state.pods;
  const ready = pods.filter((p) => p.ready).length;
  const nodes = state.nodes;
  const active = activeIncidents(state);
  const budget = state.slos.reduce((a, s) => a + s.budgetMinutes, 0);
  const errorBudget = Math.max(0, Math.min(1, budget / 1440));
  const p99 = state.slos.length ? Math.round(state.slos.reduce((a, s) => a + s.p99, 0) / state.slos.length) : 0;
  const availability = state.slos.length ? state.slos.reduce((a, s) => a + s.current, 0) / state.slos.length : 0;
  const rolloutCount = state.rollouts.filter((r) => ['Progressing', 'Paused'].includes(r.status)).length;
  const backupCoverage = state.backups.policies.filter((p) => Date.parse(state.clock) - Date.parse(p.lastSuccessAt) < 12 * 3_600_000).length;
  const restartTotal = pods.reduce((a, p) => a + p.restarts, 0);
  return {
    availability,
    errorBudget,
    readyPods: ready,
    desiredPods: pods.length,
    p99,
    nodesReady: nodes.filter((n) => n.status === 'Ready').length,
    nodeTotal: nodes.length,
    rollouts: rolloutCount,
    activeIncidents: active.length,
    backupCoverage,
    backupTotal: state.backups.policies.length,
    restartTotal,
    restartRate: pods.length ? restartTotal / pods.length : 0,
  };
}

export function podStateCounts(state, { clusterId } = {}) {
  const pods = state.pods.filter((p) => !clusterId || p.clusterId === clusterId);
  const counts = { Running: 0, Pending: 0, CrashLoopBackOff: 0, Failed: 0, Evicted: 0, Unknown: 0 };
  for (const p of pods) {
    if (p.status === 'CrashLoopBackOff' || p.status === 'ImagePullBackOff' || p.status === 'OOMKilled') counts.CrashLoopBackOff += 1;
    else if (p.status === 'Pending') counts.Pending += 1;
    else if (p.status === 'Evicted') counts.Evicted += 1;
    else if (p.status === 'Failed') counts.Failed += 1;
    else if (p.status === 'Unknown') counts.Unknown += 1;
    else counts.Running += 1;
  }
  return [
    { id: 'Running', value: counts.Running, color: 'var(--lime)' },
    { id: 'Pending', value: counts.Pending, color: 'var(--amber)' },
    { id: 'CrashLoop', value: counts.CrashLoopBackOff, color: 'var(--coral)' },
    { id: 'Evicted', value: counts.Evicted, color: 'var(--clay)' },
    { id: 'Other', value: counts.Failed + counts.Unknown, color: 'var(--steel)' },
  ].filter((d) => d.value > 0);
}

export function nodeCapacity(state, { clusterId } = {}) {
  return state.nodes
    .filter((n) => !clusterId || n.clusterId === clusterId)
    .map((n) => ({
      id: n.id,
      label: n.name.split('.')[0].replace('ip-', ''),
      clusterId: n.clusterId,
      status: n.status,
      cpu: n.used.cpu,
      memory: n.used.memory,
      disk: n.used.disk,
      pods: n.pods.length,
    }));
}

export function clusterHealth(state) {
  return state.clusters.map((c) => {
    const nodes = state.nodes.filter((n) => n.clusterId === c.id);
    const pods = state.pods.filter((p) => p.clusterId === c.id);
    return {
      ...c,
      nodesReady: nodes.filter((n) => n.status === 'Ready').length,
      nodeTotal: nodes.length,
      pods: pods.length,
      readyPods: pods.filter((p) => p.ready).length,
      cpu: nodes.length ? nodes.reduce((a, n) => a + n.used.cpu, 0) / nodes.length : 0,
      memory: nodes.length ? nodes.reduce((a, n) => a + n.used.memory, 0) / nodes.length : 0,
      p99: state.slos.filter((s) => pods.some((p) => p.workloadName === s.service)).reduce((a, s) => a + s.p99, 0) / Math.max(1, state.slos.filter((s) => pods.some((p) => p.workloadName === s.service)).length) || 0,
    };
  });
}

export function topology(state) {
  const nodes = [];
  const edges = [];
  for (const c of state.clusters) {
    nodes.push({ id: `cluster:${c.id}`, type: 'cluster', label: c.id, sub: c.region, status: c.status, x: 80 + state.clusters.indexOf(c) * 175, y: 60 });
    const wls = state.workloads.filter((w) => w.clusterId === c.id).slice(0, 4);
    wls.forEach((w, i) => {
      nodes.push({ id: `workload:${w.id}`, type: 'workload', label: w.name, sub: w.namespace, status: w.status, x: 40 + state.clusters.indexOf(c) * 175 + (i % 2) * 80, y: 180 + Math.floor(i / 2) * 70 });
      edges.push({ from: `cluster:${c.id}`, to: `workload:${w.id}` });
    });
  }
  return { nodes, edges };
}

export function recentEvents(state, { limit = 12, clusterId, severity } = {}) {
  return state.events
    .filter((e) => (!clusterId || clusterId === 'all' || e.clusterId === clusterId) && (!severity || e.severity === severity))
    .slice(0, limit);
}

export function getLogs(state, { clusterId, namespace, service, podId, level, search, previous, limit = 120 } = {}) {
  const entries = [];
  for (const pod of state.pods) {
    if (clusterId && pod.clusterId !== clusterId) continue;
    if (namespace && namespace !== 'all' && pod.namespace !== namespace) continue;
    if (service && pod.workloadName !== service) continue;
    if (podId && pod.id !== podId) continue;
    const lines = state.logs[pod.id] || [];
    for (const line of lines) {
      if (previous !== undefined && Boolean(line.previous) !== Boolean(previous)) continue;
      if (level && level !== 'all' && line.level !== level) continue;
      if (search && !`${line.message} ${JSON.stringify(line.fields)}`.toLowerCase().includes(String(search).toLowerCase())) continue;
      entries.push({ ...line, podName: pod.name, nodeId: pod.nodeId, podStatus: pod.status });
    }
  }
  return entries.sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts)).slice(0, limit);
}

export function logVolumeByService(state, { range = '1h' } = {}) {
  const services = [...new Set(state.pods.map((p) => p.workloadName))].slice(0, 8);
  return services.map((s) => {
    const pods = state.pods.filter((p) => p.workloadName === s);
    return { label: s, data: seriesFor(state, { metric: 'logVolume', service: s, range }), pods: pods.length };
  });
}

export function traceSamples(state) {
  const services = state.slos.map((s) => s.service).slice(0, 6);
  return services.map((s, i) => {
    const base = 30 + i * 34 + (hashString(s) % 30);
    const spans = [
      { id: 0, service: 'ingress-nginx', operation: 'GET /v1/' + s.replace('-api', '').replace('-gateway', ''), start: 0, duration: base + 120, depth: 0, status: i === 0 ? 'error' : 'ok' },
      { id: 1, service: s, operation: 'handle request', start: 12, duration: base, depth: 1, status: i === 0 ? 'error' : 'ok' },
      { id: 2, service: 'session-cache', operation: 'GET session', start: 22, duration: 8 + i * 2, depth: 2, status: 'ok' },
      { id: 3, service: s, operation: i % 2 ? 'db.query' : 'upstream.call', start: 40, duration: 22 + i * 6, depth: 2, status: i === 0 ? 'error' : 'ok' },
      { id: 4, service: 'otel-collector', operation: 'export spans', start: 64, duration: 12, depth: 1, status: 'ok' },
    ];
    return { id: `tr-${hashString(s).toString(16).slice(0, 12)}`, service: s, status: i === 0 ? 'error' : 'ok', duration: base + 120, at: new Date(Date.parse(state.clock) - i * 240_000).toISOString(), spans };
  });
}

export function coverageMatrix(state) {
  const dataClasses = ['etcd', 'pvc', 'registry', 'config'];
  return state.clusters.map((c) => ({
    clusterId: c.id,
    status: c.status,
    cells: dataClasses.map((d) => {
      const p = state.backups.policies.find((x) => x.clusterId === c.id && x.dataClass === d);
      const ageH = p ? (Date.parse(state.clock) - Date.parse(p.lastSuccessAt)) / 3_600_000 : 999;
      return {
        dataClass: d,
        policyId: p?.id,
        status: !p ? 'Missing' : ageH > 12 ? 'Stale' : p.status === 'Warning' ? 'Warning' : 'Healthy',
        ageH,
        retention: p?.retentionDays,
        encrypted: p?.encrypted,
        immutable: p?.immutable,
      };
    }),
  }));
}

export function backupPosture(state) {
  const policies = state.backups.policies;
  const healthy = policies.filter((p) => Date.parse(state.clock) - Date.parse(p.lastSuccessAt) < 12 * 3_600_000).length;
  const lastDrill = state.backups.drills.find((d) => d.status === 'Passed');
  return {
    coverage: policies.length ? healthy / policies.length : 0,
    healthy,
    total: policies.length,
    lastSnapshot: state.clusters.reduce((latest, c) => (Date.parse(c.lastEtcdSnapshot) > Date.parse(latest) ? c.lastEtcdSnapshot : latest), state.clusters[0]?.lastEtcdSnapshot || state.clock),
    lastDrill,
    rpoTarget: 60,
    rpoActual: Math.round((Date.parse(state.clock) - Math.max(...state.clusters.map((c) => Date.parse(c.lastEtcdSnapshot)))) / 60_000),
    rtoTarget: 240,
  };
}

export function rolloutProgress(state) {
  return state.rollouts.filter((r) => ['Progressing', 'Paused', 'Failed'].includes(r.status)).slice(0, 4);
}

export function topRestarts(state, { limit = 6 } = {}) {
  return state.pods
    .filter((p) => p.restarts > 0)
    .sort((a, b) => b.restarts - a.restarts)
    .slice(0, limit)
    .map((p) => ({ ...p, workload: state.workloads.find((w) => w.id === p.workloadId) }));
}

export function healthTimeline(state, pod) {
  if (!pod) return [];
  const base = Date.parse(state.clock) - 60 * 60_000;
  const points = [];
  for (let i = 0; i < 30; i += 1) {
    const t = base + i * 2 * 60_000;
    const failed = !pod.ready && i > 22;
    points.push({
      t,
      probe: failed ? 'fail' : 'pass',
      restarts: pod.restarts > 0 && i === 20 ? 1 : 0,
      oom: pod.status === 'OOMKilled' && i === 24,
    });
  }
  return points;
}

export function serviceCatalog(state) {
  const names = [...new Set(state.workloads.map((w) => w.name))];
  return names.map((name) => {
    const wls = state.workloads.filter((w) => w.name === name);
    return {
      name,
      team: wls[0]?.team,
      namespace: wls[0]?.namespace,
      clusters: [...new Set(wls.map((w) => w.clusterId))],
      image: wls[0]?.image,
      tag: wls[0]?.imageTag,
      status: wls.some((w) => w.status !== 'Available') ? 'Degraded' : 'Healthy',
    };
  });
}

export function revisionDiff(prev, current) {
  if (!prev || !current) return [];
  const fields = [
    ['image', prev.image, current.image],
    ['replicas', prev.replicas, current.replicas],
    ['change cause', prev.changeCause, current.changeCause],
    ['template hash', prev.templateHash, current.templateHash],
  ];
  return fields.map(([field, from, to]) => ({ field, from, to, changed: String(from) !== String(to) }));
}

export function progressStats(progress) {
  const lessons = Object.keys(progress?.lessons || {}).length;
  const incidents = Object.keys(progress?.incidents || {}).length;
  const capstones = Object.keys(progress?.capstones || {}).length;
  const assessments = Object.keys(progress?.assessments || {}).length;
  const xp = progress?.xp || 0;
  const minutes = progress?.minutes || 0;
  const readiness = Math.min(100, Math.round((lessons / 72) * 45 + (incidents / 20) * 35 + (capstones / 3) * 10 + (assessments / 2) * 10));
  return { lessons, incidents, capstones, assessments, xp, minutes, readiness };
}
