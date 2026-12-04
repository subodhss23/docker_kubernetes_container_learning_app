import { hashString } from './prng.js';
import { createInitialState, SIM_VERSION } from './seed.js';
import { INCIDENT_CATALOG } from '../content/incidents-catalog.js';

const clone = (value) => structuredClone(value);

const nowIso = (state, offset = 0) => new Date(Date.parse(state.clock) + offset).toISOString();

function cpuToMilli(value) {
  if (value === null || value === undefined) return 0;
  const s = String(value);
  if (s.endsWith('m')) return Number.parseFloat(s);
  return Number.parseFloat(s) * 1000;
}

function memToMi(value) {
  if (value === null || value === undefined) return 0;
  const s = String(value);
  if (s.endsWith('Gi')) return Number.parseFloat(s) * 1024;
  if (s.endsWith('Mi')) return Number.parseFloat(s);
  if (s.endsWith('Ki')) return Number.parseFloat(s) / 1024;
  return Number.parseFloat(s) / (1024 * 1024);
}

function cpuString(milli) {
  return milli >= 1000 ? String(Number((milli / 1000).toFixed(2))) : `${Math.round(milli)}m`;
}

function memString(mi) {
  return mi >= 1024 ? `${Number((mi / 1024).toFixed(2))}Gi` : `${Math.round(mi)}Mi`;
}

function pushEvent(state, event) {
  state.events.unshift({
    id: `evt-${state.tick}-${state.events.length}-${hashString(JSON.stringify(event)).toString(36)}`,
    ts: event.ts || nowIso(state),
    type: event.type || 'Normal',
    reason: event.reason || 'Updated',
    message: event.message || '',
    clusterId: event.clusterId || null,
    namespace: event.namespace || null,
    workloadId: event.workloadId || null,
    podId: event.podId || null,
    severity: event.severity || 'info',
  });
  state.events = state.events.slice(0, 220);
}

function pushAudit(state, actor, action, target, detail) {
  state.auditLogs.unshift({
    id: `audit-${state.tick}-${state.auditLogs.length}`,
    ts: nowIso(state),
    actor,
    action,
    target,
    detail,
  });
  state.auditLogs = state.auditLogs.slice(0, 120);
}

function findWorkload(state, name, clusterId) {
  return state.workloads.find((w) => w.name === name && (!clusterId || w.clusterId === clusterId));
}

function findNode(state, id) {
  return state.nodes.find((n) => n.id === id);
}

function nodeForPod(state, pod) {
  return state.nodes.find((n) => n.id === pod.nodeId);
}

function addLog(state, pod, message, level = 'info', stream = 'stdout') {
  if (!state.logs[pod.id]) state.logs[pod.id] = [];
  state.logs[pod.id].push({
    id: `${pod.id}-log-${Date.now()}-${state.logs[pod.id].length}`,
    podId: pod.id,
    workloadId: pod.workloadId,
    clusterId: pod.clusterId,
    namespace: pod.namespace,
    service: pod.workloadName,
    ts: nowIso(state),
    level,
    stream,
    message,
    fields: { trace_id: hashString(pod.id + state.tick).toString(16).slice(0, 12), request_id: `req_${hashString(pod.id + message).toString(36)}` },
    previous: false,
  });
  state.logs[pod.id] = state.logs[pod.id].slice(-40);
}

function updateNodeUsage(state, node) {
  if (!node) return;
  const pods = state.pods.filter((p) => p.nodeId === node.id);
  node.pods = pods.map((p) => p.id);
  let cpu = 0;
  let memory = 0;
  for (const pod of pods) {
    const wl = state.workloads.find((w) => w.id === pod.workloadId);
    if (!wl) continue;
    cpu += cpuToMilli(wl.resources.requests.cpu);
    memory += memToMi(wl.resources.requests.memory);
  }
  node.requested = { cpu, memory };
  node.used = {
    ...node.used,
    cpu: Math.max(0.06, Math.min(0.99, cpu / 1000 / node.allocatable.cpu + 0.08)),
    memory: Math.max(0.08, Math.min(0.99, memory / node.allocatable.memory + 0.08)),
  };
}

function setPodHealthy(state, pod) {
  pod.status = 'Running';
  pod.phase = 'Running';
  pod.ready = true;
  pod.reason = null;
  pod.lastTransition = nowIso(state);
  for (const c of pod.containers) {
    c.state = 'running';
    c.ready = true;
    c.reason = null;
    c.exitCode = 0;
    c.startedAt = nowIso(state);
    c.lastState = c.restartCount ? c.lastState : null;
    if (c.probe) {
      c.probe.lastResult = 'pass';
      c.probe.consecutiveFailures = 0;
    }
  }
  pod.health.probes = pod.health.probes.map((p) => ({ ...p, lastResult: 'pass', consecutiveFailures: 0 }));
  pod.health.lastExitCode = 0;
  if (pod.nodeId) {
    const node = findNode(state, pod.nodeId);
    if (node) {
      pod.nodeName = node.name;
      updateNodeUsage(state, node);
    }
  }
}

function recomputeWorkload(state, wl) {
  if (!wl) return;
  const pods = state.pods.filter((p) => p.workloadId === wl.id);
  wl.readyReplicas = pods.filter((p) => p.ready).length;
  wl.availableReplicas = wl.readyReplicas;
  wl.updatedReplicas = pods.length;
  if (pods.some((p) => p.status === 'CrashLoopBackOff')) wl.status = 'CrashLoopBackOff';
  else if (pods.some((p) => p.status === 'ImagePullBackOff')) wl.status = 'ImagePullBackOff';
  else if (pods.some((p) => p.status === 'OOMKilled')) wl.status = 'OOMKilled';
  else if (pods.length === 0) wl.status = 'Scaled to zero';
  else if (pods.some((p) => !p.ready) && wl.readyReplicas > 0) wl.status = 'Progressing';
  else if (pods.some((p) => !p.ready)) wl.status = 'Degraded';
  else wl.status = 'Available';
  wl.updatedAt = nowIso(state);
  const svc = state.services.find((s) => s.clusterId === wl.clusterId && s.namespace === wl.namespace && s.name === (wl.serviceName || wl.name));
  if (svc) {
    svc.endpoints = pods.filter((p) => p.ready && p.ip).map((p) => `${p.ip}:${wl.ports[0]}`);
    svc.status = svc.endpoints.length ? 'Healthy' : 'No endpoints';
  }
}

function recomputeCluster(state, cluster) {
  if (!cluster) return;
  const nodes = state.nodes.filter((n) => n.clusterId === cluster.id);
  const active = state.incidents.filter((i) => i.clusterId === cluster.id && i.status === 'active');
  if (cluster.etcd === 'Degraded' || nodes.some((n) => n.status === 'NotReady') || nodes.some((n) => n.diskPressure)) {
    cluster.status = active.some((i) => i.severity === 1) ? 'Critical' : 'Degraded';
  } else if (active.some((i) => i.severity <= 2)) {
    cluster.status = 'Degraded';
  } else {
    cluster.status = 'Healthy';
  }
  cluster.conditions = [
    { type: 'ControlPlaneHealthy', status: cluster.etcd === 'Degraded' ? 'False' : 'True' },
    { type: 'EtcdQuorum', status: cluster.etcd === 'Degraded' ? 'False' : 'True' },
    { type: 'NodeReady', status: nodes.every((n) => n.status === 'Ready') ? 'True' : 'False' },
  ];
}

function refreshDerived(state) {
  for (const cluster of state.clusters) {
    for (const node of state.nodes.filter((n) => n.clusterId === cluster.id)) updateNodeUsage(state, node);
    recomputeCluster(state, cluster);
  }
  for (const wl of state.workloads) recomputeWorkload(state, wl);
  for (const ns of state.namespaces) {
    const pods = state.pods.filter((p) => p.clusterId === ns.clusterId && p.namespace === ns.name);
    const wls = state.workloads.filter((w) => w.clusterId === ns.clusterId && w.namespace === ns.name);
    ns.used = {
      pods: pods.length,
      cpu: Math.round(wls.reduce((a, w) => a + cpuToMilli(w.resources.requests.cpu) * w.replicas, 0)),
      memory: Math.round(wls.reduce((a, w) => a + memToMi(w.resources.requests.memory) * w.replicas, 0)),
    };
  }
}

function spawnPod(state, wl, overrides = {}) {
  const cluster = state.clusters.find((c) => c.id === wl.clusterId);
  const nodes = state.nodes.filter((n) => n.clusterId === wl.clusterId && n.role === 'worker' && !n.unschedulable);
  const node = overrides.nodeId ? findNode(state, overrides.nodeId) : nodes.sort((a, b) => a.pods.length - b.pods.length)[0];
  const base = state.pods.find((p) => p.workloadId === wl.id);
  const idx = state.pods.filter((p) => p.workloadId === wl.id).length;
  const hash = (hashString(`${wl.id}:${idx}:${state.tick}`) >>> 0).toString(36).slice(0, 8);
  const id = `pod-${wl.clusterId}-${wl.name}-${idx}-${state.tick}`;
  const pod = base
    ? clone(base)
    : {
        id,
        name: `${wl.name}-${hash}-${['x2k4p', 'm8q7r', 'v9n2c', 'h4s6d'][idx % 4]}`,
        clusterId: wl.clusterId,
        namespace: wl.namespace,
        workloadId: wl.id,
        workloadName: wl.name,
        status: 'Running',
        phase: 'Running',
        ready: true,
        restarts: 0,
        reason: null,
        ip: `10.42.${idx + 1}.${(hashString(id) % 200) + 20}`,
        ageMinutes: 0,
        startedAt: nowIso(state),
        lastTransition: nowIso(state),
        labels: { app: wl.name, podTemplateHash: 'new' },
        containers: [
          {
            name: wl.name,
            image: `${wl.image}:${wl.imageTag}`,
            state: 'running',
            ready: true,
            restartCount: 0,
            startedAt: nowIso(state),
            finishedAt: null,
            lastState: null,
            exitCode: 0,
            reason: null,
            ports: wl.ports,
            resources: wl.resources,
            probe: { ...wl.probes.readiness, lastResult: 'pass', consecutiveFailures: 0 },
          },
        ],
        owner: 'ReplicaSet',
        health: { probes: [], oomKilled: 0, lastExitCode: 0, lastRestartAt: null },
      };
  pod.id = id;
  pod.name = `${wl.name}-${hash}-${['x2k4p', 'm8q7r', 'v9n2c', 'h4s6d'][idx % 4]}`;
  pod.status = overrides.status || 'Running';
  pod.phase = overrides.phase || 'Running';
  pod.ready = overrides.ready ?? true;
  pod.reason = overrides.reason || null;
  pod.restarts = overrides.restarts ?? 0;
  pod.nodeId = node?.id || null;
  pod.nodeName = node?.name || null;
  pod.ip = node ? `10.42.${idx + 1}.${(hashString(id) % 200) + 20}` : null;
  pod.containers[0].image = `${wl.image}:${wl.imageTag}`;
  pod.containers[0].ready = pod.ready;
  pod.containers[0].state = pod.ready ? 'running' : overrides.state || 'waiting';
  pod.containers[0].reason = pod.reason;
  if (!pod.ready) {
    pod.containers[0].ready = false;
  }
  state.pods.push(pod);
  if (node) {
    node.pods.push(pod.id);
    updateNodeUsage(state, node);
  }
  if (!state.logs[pod.id]) state.logs[pod.id] = [];
  addLog(state, pod, `${pod.name} started on ${pod.nodeName || 'pending'} (${cluster?.region || 'unknown'})`, 'info');
  pushEvent(state, {
    type: 'Normal',
    reason: 'Created',
    message: `Created pod ${pod.namespace}/${pod.name}`,
    clusterId: pod.clusterId,
    namespace: pod.namespace,
    workloadId: wl.id,
    podId: pod.id,
  });
  return pod;
}

function removePod(state, pod, reason = 'Deleted') {
  const node = nodeForPod(state, pod);
  if (node) {
    node.pods = node.pods.filter((id) => id !== pod.id);
    updateNodeUsage(state, node);
  }
  state.pods = state.pods.filter((p) => p.id !== pod.id);
  delete state.logs[pod.id];
  pushEvent(state, {
    type: 'Normal',
    reason,
    message: `${reason} pod ${pod.namespace}/${pod.name}`,
    clusterId: pod.clusterId,
    namespace: pod.namespace,
    workloadId: pod.workloadId,
    podId: pod.id,
  });
}

function resolveIncidentAlert(state, incidentId) {
  for (const alert of state.alerts) {
    if (alert.incidentId === incidentId && alert.status === 'firing') {
      alert.status = 'resolved';
      alert.resolvedAt = nowIso(state);
    }
  }
}

function setIncidentStatus(state, id, status, phase) {
  const incident = state.incidents.find((i) => i.id === id);
  if (!incident) return;
  incident.status = status;
  incident.phase = phase || incident.phase;
  if (status === 'active' && !incident.startedAt) incident.startedAt = nowIso(state);
  if (status === 'resolved') {
    incident.resolvedAt = nowIso(state);
    incident.phase = 'Resolved';
    resolveIncidentAlert(state, id);
    pushAudit(state, 'maya.chen', 'incident.resolve', id, incident.title);
  }
  incident.timeline = incident.timeline || [];
  incident.timeline.push({ ts: nowIso(state), type: status, text: `Status → ${status}${phase ? ` / ${phase}` : ''}` });
}

function applyScenario(state, incidentId) {
  const incident = state.incidents.find((i) => i.id === incidentId);
  if (!incident) return;
  setIncidentStatus(state, incidentId, 'active', 'Investigating');

  if (incidentId === 'inc-01') {
    const wl = findWorkload(state, 'checkout-api', 'staging-usw2');
    if (wl) {
      wl.env = wl.env.map((e) => (e.name === 'CHECKOUT_MODE' ? { ...e, value: 'production-ish' } : e));
      for (const pod of state.pods.filter((p) => p.workloadId === wl.id)) {
        pod.status = 'CrashLoopBackOff';
        pod.ready = false;
        pod.reason = 'CrashLoopBackOff';
        pod.restarts = 6;
        pod.containers[0].state = 'waiting';
        pod.containers[0].ready = false;
        pod.containers[0].exitCode = 1;
        pod.containers[0].reason = 'Error';
        pod.containers[0].lastState = { terminated: { reason: 'Error', exitCode: 1, finishedAt: nowIso(state, -60_000) } };
        pod.health.lastExitCode = 1;
        addLog(state, pod, 'FATAL: invalid configuration: CHECKOUT_MODE must be one of strict|lenient', 'error', 'stderr');
      }
    }
  }

  if (incidentId === 'inc-02') {
    const wl = findWorkload(state, 'search-indexer', 'prod-use1');
    if (wl) {
      wl.imageTag = 'v3.8.0-typo';
      wl.digest = 'sha256:' + 'deadbeef'.repeat(8);
      for (const pod of state.pods.filter((p) => p.workloadId === wl.id)) {
        pod.status = 'ImagePullBackOff';
        pod.phase = 'Pending';
        pod.ready = false;
        pod.reason = 'ImagePullBackOff';
        pod.containers[0].state = 'waiting';
        pod.containers[0].reason = 'ImagePullBackOff';
        pod.containers[0].image = `${wl.image}:${wl.imageTag}`;
      }
    }
  }

  if (incidentId === 'inc-03') {
    const wl = findWorkload(state, 'payment-gateway', 'prod-euw1');
    if (wl) {
      wl.resources.requests = { cpu: '8', memory: '32Gi' };
      for (const pod of state.pods.filter((p) => p.workloadId === wl.id)) {
        const node = nodeForPod(state, pod);
        if (node) node.pods = node.pods.filter((id) => id !== pod.id);
        pod.nodeId = null;
        pod.nodeName = null;
        pod.ip = null;
        pod.status = 'Pending';
        pod.phase = 'Pending';
        pod.ready = false;
        pod.reason = 'Unschedulable';
        pod.containers[0].state = 'waiting';
        pod.containers[0].ready = false;
        pod.containers[0].reason = 'Unschedulable';
      }
    }
  }

  if (incidentId === 'inc-04') {
    const wl = findWorkload(state, 'checkout-api', 'prod-use1');
    const svc = state.services.find((s) => s.clusterId === 'prod-use1' && s.namespace === 'checkout' && s.name === 'checkout-api');
    if (svc) {
      svc.selector = { app: 'checkout-api-v2' };
      svc.endpoints = [];
      svc.status = 'No endpoints';
    }
    if (wl) wl.status = 'Available';
    for (const pod of state.pods.filter((p) => p.workloadId === wl?.id)) {
      addLog(state, pod, 'GET /v1/checkout 502 upstream connect error: no healthy upstream', 'error', 'stderr');
    }
  }

  if (incidentId === 'inc-05') {
    const wl = findWorkload(state, 'ledger-worker', 'prod-apse1');
    if (wl) {
      wl.resources.limits = { ...wl.resources.limits, memory: '128Mi' };
      for (const pod of state.pods.filter((p) => p.workloadId === wl.id)) {
        pod.status = 'OOMKilled';
        pod.ready = false;
        pod.reason = 'OOMKilled';
        pod.restarts = 5;
        pod.containers[0].state = 'terminated';
        pod.containers[0].ready = false;
        pod.containers[0].exitCode = 137;
        pod.containers[0].reason = 'OOMKilled';
        pod.containers[0].lastState = { terminated: { reason: 'OOMKilled', exitCode: 137, finishedAt: nowIso(state, -120_000) } };
        pod.health.oomKilled = 3;
        pod.health.lastExitCode = 137;
        addLog(state, pod, 'fatal error: runtime: out of memory', 'error', 'stderr');
      }
    }
  }

  if (incidentId === 'inc-06') {
    const wl = findWorkload(state, 'identity-api', 'prod-use1');
    if (wl) {
      wl.probes.readiness.path = '/health';
      const pods = state.pods.filter((p) => p.workloadId === wl.id);
      pods.forEach((pod, i) => {
        if (i % 2 === 0) {
          pod.ready = false;
          pod.status = 'Running';
          pod.containers[0].ready = false;
          pod.containers[0].probe = { ...pod.containers[0].probe, path: '/health', lastResult: 'fail', consecutiveFailures: 4 };
          pod.health.probes = pod.health.probes.map((p) => (p.type === 'readiness' ? { ...p, path: '/health', lastResult: 'fail', consecutiveFailures: 4 } : p));
        }
      });
      wl.status = 'Progressing';
      for (const pod of pods.filter((p) => !p.ready)) {
        addLog(state, pod, 'GET /health 404 0ms readiness probe failed: 404 Not Found', 'warn', 'stderr');
      }
    }
  }

  if (incidentId === 'inc-07') {
    state.networkPolicies = state.networkPolicies || [];
    if (!state.networkPolicies.some((p) => p.id === 'np-staging-deny-all')) {
      state.networkPolicies.push({
        id: 'np-staging-deny-all',
        clusterId: 'staging-usw2',
        namespace: 'checkout',
        name: 'deny-all',
        podSelector: {},
        policyTypes: ['Ingress', 'Egress'],
        ingress: [],
        egress: [],
        status: 'Active',
      });
    }
    const wl = findWorkload(state, 'checkout-api', 'staging-usw2');
    if (wl) {
      wl.status = 'Degraded';
      for (const pod of state.pods.filter((p) => p.workloadId === wl.id)) {
        addLog(state, pod, 'lookup payment-gateway.payments.svc.cluster.local on 10.96.0.10:53: read udp: i/o timeout', 'error', 'stderr');
      }
    }
  }

  if (incidentId === 'inc-08') {
    const node = state.nodes.find((n) => n.clusterId === 'prod-euw1' && n.role === 'worker');
    if (node) {
      node.diskPressure = true;
      node.used.disk = 0.94;
      node.conditions = node.conditions.map((c) => (c.type === 'DiskPressure' ? { ...c, status: 'True', reason: 'KubeletDiskPressure' } : c));
      const victims = state.pods.filter((p) => p.nodeId === node.id).slice(0, 2);
      for (const pod of victims) {
        pod.status = 'Evicted';
        pod.ready = false;
        pod.reason = 'Evicted';
        node.pods = node.pods.filter((id) => id !== pod.id);
      }
    }
  }

  if (incidentId === 'inc-09') {
    const wl = findWorkload(state, 'search-api', 'prod-use1');
    if (wl) {
      wl.resources.requests = { cpu: '0', memory: '0' };
      wl.hpaState.current = wl.hpaState.min;
      wl.status = 'Degraded';
      pushEvent(state, { type: 'Warning', reason: 'FailedGetResourceMetric', message: 'horizontal-pod-autoscaler unable to get metrics: missing request for cpu', clusterId: wl.clusterId, namespace: wl.namespace, workloadId: wl.id, severity: 'warn' });
    }
  }

  if (incidentId === 'inc-10') {
    const wl = findWorkload(state, 'checkout-api', 'prod-use1');
    if (wl) {
      wl.strategyState = { type: 'Canary', canaryPercent: 25, paused: true };
      const roll = state.rollouts.find((r) => r.id === 'roll-001');
      if (roll) roll.status = 'Paused';
      const pods = state.pods.filter((p) => p.workloadId === wl.id).slice(0, 1);
      for (const pod of pods) {
        pod.status = 'CrashLoopBackOff';
        pod.ready = false;
        pod.reason = 'CrashLoopBackOff';
        addLog(state, pod, 'panic: canary build 2.15.0 failed health check (exit 1)', 'error', 'stderr');
      }
    }
  }

  if (incidentId === 'inc-11') {
    const wl = findWorkload(state, 'otel-collector', 'prod-use1');
    if (wl) {
      wl.resources.limits = { ...wl.resources.limits, memory: '128Mi' };
      for (const pod of state.pods.filter((p) => p.workloadId === wl.id)) {
        pod.status = 'OOMKilled';
        pod.ready = false;
        pod.reason = 'OOMKilled';
        pod.health.oomKilled = 4;
        pod.health.lastExitCode = 137;
        state.logs[pod.id] = [];
      }
    }
  }

  if (incidentId === 'inc-12') {
    const wl = findWorkload(state, 'growth-experiments', 'prod-euw1');
    if (wl) {
      wl.revision = 4;
      wl.imageTag = 'v1.9.2';
      for (const pod of state.pods.filter((p) => p.workloadId === wl.id)) {
        pod.status = 'CrashLoopBackOff';
        pod.ready = false;
        pod.reason = 'CrashLoopBackOff';
        pod.containers[0].image = 'vela/growth-experiments:v1.9.2';
        addLog(state, pod, 'ERROR experiment allocator: schema mismatch (v1.9.2 expects allocation_v1)', 'error', 'stderr');
      }
    }
  }

  if (incidentId === 'inc-13') {
    const policy = state.backups.policies.find((p) => p.clusterId === 'prod-euw1' && p.dataClass === 'etcd');
    if (policy) {
      policy.status = 'Warning';
      policy.lastSuccessAt = nowIso(state, -26 * 3_600_000);
      policy.lastRunAt = nowIso(state, -26 * 3_600_000);
    }
    const cluster = state.clusters.find((c) => c.id === 'prod-euw1');
    if (cluster) cluster.lastEtcdSnapshot = nowIso(state, -26 * 3_600_000);
  }

  if (incidentId === 'inc-14') {
    const ns = state.namespaces.find((n) => n.clusterId === 'staging-usw2' && n.name === 'data');
    if (ns) ns.status = 'Terminating';
    for (const pod of state.pods.filter((p) => p.clusterId === 'staging-usw2' && p.namespace === 'data')) {
      pod.status = 'Unknown';
      pod.ready = false;
      pod.reason = 'NamespaceTerminating';
    }
  }

  if (incidentId === 'inc-15') {
    const cluster = state.clusters.find((c) => c.id === 'prod-use1');
    if (cluster) {
      cluster.etcd = 'Degraded';
      cluster.apiLatency = 1840;
      cluster.scheduler = 'Degraded';
      cluster.status = 'Critical';
    }
    pushEvent(state, { type: 'Warning', reason: 'EtcdQuorumLost', message: 'etcd cluster lost quorum (2/3 members unhealthy)', clusterId: 'prod-use1', namespace: 'kube-system', severity: 'critical' });
  }

  if (incidentId === 'inc-16') {
    state.certificates = state.certificates || [];
    if (!state.certificates.some((c) => c.id === 'cert-edge-wildcard')) {
      state.certificates.push({ id: 'cert-edge-wildcard', clusterId: 'edge-gru', namespace: 'edge', name: '*.edge.vela.systems', issuer: 'letsencrypt', expiresAt: nowIso(state, -2 * 86_400_000), status: 'Expired', serial: '3a:7f:...:c1' });
    }
    const wl = findWorkload(state, 'edge-proxy', 'edge-gru');
    if (wl) {
      wl.status = 'Degraded';
      for (const pod of state.pods.filter((p) => p.workloadId === wl.id)) {
        addLog(state, pod, 'x509: certificate has expired or is not yet valid: current time is after 2026-11-30T00:00:00Z', 'error', 'stderr');
      }
    }
  }

  if (incidentId === 'inc-17') {
    const wl = findWorkload(state, 'fraud-scorer', 'prod-apse1');
    if (wl) {
      wl.resources.requests = { cpu: '8', memory: '16Gi' };
      wl.status = 'Degraded';
      const node = state.nodes.find((n) => n.clusterId === 'prod-apse1' && n.pods.some((id) => state.pods.find((p) => p.id === id)?.workloadId === wl.id));
      if (node) {
        node.used.cpu = 0.97;
        node.used.memory = 0.91;
      }
    }
  }

  if (incidentId === 'inc-18') {
    const wl = findWorkload(state, 'identity-api', 'prod-use1');
    const img = state.images.find((i) => i.repo === 'vela/identity-api');
    if (img) {
      img.severity = 'critical';
      img.scanStatus = 'Critical findings';
      img.findings = [{ id: 'CVE-2026-9911', severity: 'Critical', package: 'openssl', installed: '3.1.4-r0', fixed: '3.1.6-r0', title: 'Remote code execution in TLS handshake' }];
    }
    if (wl) wl.status = 'ImagePullBackOff';
  }

  if (incidentId === 'inc-19') {
    const node = state.nodes.find((n) => n.clusterId === 'prod-use1' && n.role === 'worker');
    if (node) {
      node.status = 'NotReady';
      node.lastHeartbeat = nowIso(state, -8 * 60_000);
      node.conditions = node.conditions.map((c) => (c.type === 'Ready' ? { ...c, status: 'False', reason: 'KubeletNotReady' } : c));
    }
  }

  if (incidentId === 'inc-20') {
    const cluster = state.clusters.find((c) => c.id === 'prod-use1');
    if (cluster) cluster.status = 'Critical';
    const wl = findWorkload(state, 'checkout-api', 'prod-use1');
    if (wl) {
      const pods = state.pods.filter((p) => p.workloadId === wl.id);
      pods.slice(0, Math.ceil(pods.length / 2)).forEach((pod) => {
        pod.status = 'CrashLoopBackOff';
        pod.ready = false;
        pod.reason = 'CrashLoopBackOff';
      });
    }
  }

  refreshDerived(state);
  pushAudit(state, 'system', 'incident.activate', incidentId, `Scenario applied for ${incident.title}`);
}

function completeRollback(state, wl, targetRevision, actor = 'maya.chen') {
  if (!wl) return;
  const rev = wl.revisions.find((r) => r.revision === targetRevision);
  if (!rev) return;
  const image = rev.image;
  const tag = image.split(':').pop();
  wl.imageTag = tag;
  wl.revision = Math.max(...wl.revisions.map((r) => r.revision)) + 1;
  wl.revisions.push({
    revision: wl.revision,
    image,
    replicas: rev.replicas,
    templateHash: `rb${hashString(`${wl.id}:${targetRevision}:${state.tick}`).toString(16).slice(0, 8)}`,
    changeCause: `rollback: restore revision ${targetRevision}`,
    author: actor,
    at: nowIso(state),
    status: 'Current',
  });
  wl.revisions = wl.revisions.map((r) => (r.revision === wl.revision ? r : { ...r, status: 'Superseded' }));
  for (const pod of state.pods.filter((p) => p.workloadId === wl.id)) {
    setPodHealthy(state, pod);
    pod.containers[0].image = image;
    addLog(state, pod, `rollback to revision ${targetRevision} (${image}) — pod restarted`, 'info');
  }
  pushEvent(state, { type: 'Normal', reason: 'Rollback', message: `Rolled back ${wl.namespace}/${wl.name} to revision ${targetRevision}`, clusterId: wl.clusterId, namespace: wl.namespace, workloadId: wl.id });
  pushAudit(state, actor, 'rollout.rollback', `${wl.name} / ${wl.clusterId}`, `Restored revision ${targetRevision}`);
}

export function reduce(state, action) {
  if (!action || !action.type) return state;
  switch (action.type) {
    case 'TICK': {
      if (state.paused) return state;
      const next = { ...state, tick: state.tick + 1, clock: new Date(Date.parse(state.clock) + 3000).toISOString() };
      next.alerts = state.alerts.map((a) => (a.silencedUntil && Date.parse(a.silencedUntil) < Date.parse(next.clock) ? { ...a, status: 'resolved', resolvedAt: next.clock } : a));
      next.rollouts = state.rollouts.map((r) => {
        if (r.status !== 'Progressing') return r;
        const step = Math.min(r.currentStep + 1, r.steps.length);
        const pct = r.steps[step - 1] ?? 100;
        return { ...r, currentStep: step, canaryPercent: pct, status: pct >= 100 ? 'Succeeded' : 'Progressing' };
      });
      return next;
    }
    case 'TOGGLE_PAUSE':
      return { ...state, paused: !state.paused };
    case 'SET_PAUSED':
      return { ...state, paused: Boolean(action.value) };
    case 'SET_RANGE':
      return { ...state, timeRange: action.range };
    case 'SET_CLUSTER':
      return { ...state, activeClusterId: action.clusterId };
    case 'SET_NAMESPACE':
      return { ...state, activeNamespace: action.namespace };
    case 'RESET_SIM':
      return createInitialState();
    case 'SET_INCIDENT_FLAGS':
      return { ...state, incidentFlags: { ...state.incidentFlags, ...action.flags } };

    case 'CREATE_LOG_ALERT': {
      const next = clone(state);
      const id = `alert-log-${next.alerts.length + 1}`;
      next.alerts.unshift({
        id,
        title: action.title || `Log alert: ${action.query || 'error rate'}`,
        severity: Number(action.severity || 3),
        source: 'log-alert',
        status: 'firing',
        startedAt: nowIso(next),
        acknowledged: false,
        silencedUntil: null,
        clusterId: action.clusterId || next.activeClusterId,
        incidentId: null,
        service: action.service || 'otel-collector',
        query: action.query,
      });
      pushEvent(next, { type: 'Warning', reason: 'LogAlertFiring', message: action.title || 'Log-based alert created', clusterId: action.clusterId || next.activeClusterId, namespace: 'observability', severity: 'warn' });
      pushAudit(next, 'maya.chen', 'alert.log.create', action.query || 'log query', action.title || 'Log-based alert');
      return next;
    }
    case 'ACK_ALERT': {
      const next = clone(state);
      const a = next.alerts.find((x) => x.id === action.id);
      if (a) {
        a.acknowledged = true;
        a.acknowledgedAt = nowIso(next);
      }
      return next;
    }
    case 'SILENCE_ALERT': {
      const next = clone(state);
      const a = next.alerts.find((x) => x.id === action.id);
      if (a) {
        a.silencedUntil = nowIso(next, (action.minutes || 60) * 60_000);
        a.acknowledged = true;
      }
      return next;
    }
    case 'RESOLVE_ALERT': {
      const next = clone(state);
      const a = next.alerts.find((x) => x.id === action.id);
      if (a) {
        a.status = 'resolved';
        a.resolvedAt = nowIso(next);
      }
      return next;
    }

    case 'START_INCIDENT': {
      const next = clone(state);
      const inc = next.incidents.find((i) => i.id === action.id);
      if (!inc) return state;
      applyScenario(next, action.id);
      inc.owner = action.owner || 'Maya Chen';
      inc.phase = 'Investigating';
      inc.timeline.push({ ts: nowIso(next), type: 'start', text: 'Incident activated by on-call' });
      refreshDerived(next);
      return next;
    }
    case 'ACK_INCIDENT': {
      const next = clone(state);
      const inc = next.incidents.find((i) => i.id === action.id);
      if (inc) {
        inc.phase = 'Investigating';
        inc.acknowledgedAt = nowIso(next);
        inc.timeline.push({ ts: nowIso(next), type: 'ack', text: 'Acknowledged' });
      }
      return next;
    }
    case 'ADD_INCIDENT_NOTE': {
      const next = clone(state);
      const inc = next.incidents.find((i) => i.id === action.id);
      if (inc) inc.timeline.push({ ts: nowIso(next), type: 'note', text: action.text });
      return next;
    }
    case 'RESOLVE_INCIDENT': {
      const next = clone(state);
      setIncidentStatus(next, action.id, 'resolved', 'Resolved');
      const inc = next.incidents.find((i) => i.id === action.id);
      if (inc) {
        inc.resolvedAt = nowIso(next);
        inc.resolution = action.note || 'Resolved by on-call.';
      }
      refreshDerived(next);
      return next;
    }

    case 'SCALE_WORKLOAD': {
      const next = clone(state);
      const wl = next.workloads.find((w) => w.id === action.id);
      if (!wl) return state;
      const desired = Math.max(0, Math.min(50, Number(action.replicas) || 0));
      const current = next.pods.filter((p) => p.workloadId === wl.id);
      if (desired > current.length) {
        for (let i = current.length; i < desired; i += 1) spawnPod(next, wl);
      } else if (desired < current.length) {
        current.slice(desired).forEach((pod) => removePod(next, pod, 'Scaled down'));
      }
      wl.replicas = desired;
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'workload.scale', `${wl.name} / ${wl.clusterId}`, `Replicas ${current.length} → ${desired}`);
      return next;
    }

    case 'SET_ENV': {
      const next = clone(state);
      const wl = next.workloads.find((w) => w.id === action.id);
      if (!wl) return state;
      wl.env = wl.env.map((e) => (e.name === action.name ? { ...e, value: action.value } : e));
      for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) {
        if (pod.status === 'CrashLoopBackOff') {
          setPodHealthy(next, pod);
          addLog(next, pod, `env ${action.name}=${action.value} applied — container restarted cleanly`, 'info');
        }
      }
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'workload.set-env', `${wl.name} / ${wl.clusterId}`, `${action.name}=${action.value}`);
      return next;
    }

    case 'SET_IMAGE': {
      const next = clone(state);
      const wl = next.workloads.find((w) => w.id === action.id);
      if (!wl) return state;
      wl.imageTag = action.tag;
      wl.digest = action.digest || 'sha256:' + hashString(`${wl.image}:${action.tag}`).toString(16).repeat(8).slice(0, 64);
      const img = next.images.find((i) => i.repo === wl.image);
      if (img) {
        img.tag = action.tag;
        img.digest = wl.digest;
        if (!action.tag.includes('bad') && !action.tag.includes('typo')) {
          img.severity = 'clean';
          img.scanStatus = 'Clean';
          img.findings = [];
        }
      }
      wl.revision += 1;
      wl.revisions = wl.revisions.map((r) => ({ ...r, status: 'Superseded' }));
      wl.revisions.push({ revision: wl.revision, image: `${wl.image}:${action.tag}`, replicas: wl.replicas, templateHash: hashString(`${wl.id}:${action.tag}`).toString(16).slice(0, 10), changeCause: `set image: ${action.tag}`, author: 'maya.chen', at: nowIso(next), status: 'Current' });
      for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) {
        pod.containers[0].image = `${wl.image}:${action.tag}`;
        if (action.tag.includes('bad') || action.tag.includes('typo')) {
          pod.status = 'CrashLoopBackOff';
          pod.ready = false;
          pod.reason = 'CrashLoopBackOff';
        } else {
          setPodHealthy(next, pod);
        }
        addLog(next, pod, `image updated to ${wl.image}:${action.tag}`, 'info');
      }
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'workload.set-image', `${wl.name} / ${wl.clusterId}`, `Image → ${action.tag}`);
      return next;
    }

    case 'SET_RESOURCES': {
      const next = clone(state);
      const wl = next.workloads.find((w) => w.id === action.id);
      if (!wl) return state;
      if (action.requests) wl.resources.requests = { ...wl.resources.requests, ...action.requests };
      if (action.limits) wl.resources.limits = { ...wl.resources.limits, ...action.limits };
      if (wl.name === 'search-api') wl.hpaState.current = Math.max(wl.hpaState.current, 10);
      for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) {
        pod.containers[0].resources = wl.resources;
        if (['Pending', 'OOMKilled', 'CrashLoopBackOff'].includes(pod.status)) {
          if (!pod.nodeId) {
            const nodes = next.nodes.filter((n) => n.clusterId === wl.clusterId && n.role === 'worker' && !n.unschedulable);
            const node = nodes.sort((a, b) => a.pods.length - b.pods.length)[0];
            if (node) {
              pod.nodeId = node.id;
              pod.nodeName = node.name;
              node.pods.push(pod.id);
            }
          }
          setPodHealthy(next, pod);
          addLog(next, pod, 'resources updated — container restarted and probe passing', 'info');
        }
      }
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'workload.set-resources', `${wl.name} / ${wl.clusterId}`, JSON.stringify({ requests: wl.resources.requests, limits: wl.resources.limits }));
      return next;
    }

    case 'PATCH_PROBE': {
      const next = clone(state);
      const wl = next.workloads.find((w) => w.id === action.id);
      if (!wl) return state;
      const probe = action.probe || 'readiness';
      wl.probes[probe].path = action.path;
      for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) {
        if (pod.status === 'Progressing' || !pod.ready) setPodHealthy(next, pod);
        pod.health.probes = pod.health.probes.map((p) => (p.type === probe ? { ...p, path: action.path, lastResult: 'pass', consecutiveFailures: 0 } : p));
      }
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'workload.patch-probe', `${wl.name} / ${wl.clusterId}`, `${probe} path → ${action.path}`);
      return next;
    }

    case 'PATCH_SERVICE': {
      const next = clone(state);
      const svc = next.services.find((s) => s.id === action.id);
      if (!svc) return state;
      svc.selector = action.selector || svc.selector;
      const pods = next.pods.filter((p) => p.clusterId === svc.clusterId && p.namespace === svc.namespace && p.labels.app === svc.selector.app && p.ready);
      svc.endpoints = pods.map((p) => `${p.ip || '10.42.0.1'}:${p.containers[0]?.ports?.[0] || 8080}`);
      svc.status = svc.endpoints.length ? 'Healthy' : 'No endpoints';
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'service.patch', `${svc.name} / ${svc.clusterId}`, JSON.stringify(svc.selector));
      return next;
    }

    case 'DELETE_RESOURCE': {
      const next = clone(state);
      const { resource, id } = action;
      if (resource === 'networkpolicy') {
        next.networkPolicies = (next.networkPolicies || []).filter((p) => p.id !== id && p.name !== id);
        const wl = findWorkload(next, 'checkout-api', 'staging-usw2');
        if (wl) for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) setPodHealthy(next, pod);
      }
      if (resource === 'pod') {
        const pod = next.pods.find((p) => p.id === id);
        if (pod) removePod(next, pod, 'Deleted');
      }
      refreshDerived(next);
      pushAudit(next, 'maya.chen', `${resource}.delete`, id, 'Deleted via console');
      return next;
    }

    case 'CORDON_NODE': {
      const next = clone(state);
      const node = findNode(next, action.id);
      if (!node) return state;
      node.unschedulable = true;
      pushEvent(next, { type: 'Normal', reason: 'NodeCordoned', message: `Node ${node.name} cordoned`, clusterId: node.clusterId, namespace: 'kube-system' });
      return next;
    }
    case 'UNCORDON_NODE': {
      const next = clone(state);
      const node = findNode(next, action.id);
      if (!node) return state;
      node.unschedulable = false;
      pushEvent(next, { type: 'Normal', reason: 'NodeUncordoned', message: `Node ${node.name} uncordoned`, clusterId: node.clusterId, namespace: 'kube-system' });
      return next;
    }
    case 'DRAIN_NODE': {
      const next = clone(state);
      const node = findNode(next, action.id);
      if (!node) return state;
      node.unschedulable = true;
      const movable = next.pods.filter((p) => p.nodeId === node.id);
      const targets = next.nodes.filter((n) => n.clusterId === node.clusterId && n.id !== node.id && n.role === 'worker' && !n.unschedulable);
      for (const pod of movable) {
        const target = targets.sort((a, b) => a.pods.length - b.pods.length)[0];
        if (!target) continue;
        node.pods = node.pods.filter((id) => id !== pod.id);
        target.pods.push(pod.id);
        pod.nodeId = target.id;
        pod.nodeName = target.name;
        pod.lastTransition = nowIso(next);
      }
      node.diskPressure = false;
      node.used.disk = 0.44;
      node.conditions = node.conditions.map((c) => (c.type === 'DiskPressure' ? { ...c, status: 'False' } : c));
      updateNodeUsage(next, node);
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'node.drain', node.name, `Drained ${movable.length} pods`);
      return next;
    }
    case 'REPLACE_NODE': {
      const next = clone(state);
      const node = findNode(next, action.id);
      if (!node) return state;
      node.status = 'Ready';
      node.unschedulable = false;
      node.diskPressure = false;
      node.used.disk = 0.36;
      node.lastHeartbeat = nowIso(next);
      node.conditions = node.conditions.map((c) => ({ ...c, status: c.type === 'Ready' ? 'True' : 'False' }));
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'node.replace', node.name, 'Replaced unhealthy node with a new instance');
      return next;
    }

    case 'RUN_GAME_DAY': {
      const next = clone(state);
      next.gameDays = next.gameDays || [];
      const experiment = action.experiment || 'pod-kill';
      const clusterId = action.clusterId || next.activeClusterId;
      const wl = next.workloads.find((w) => w.id === action.workloadId) || next.workloads.find((w) => w.clusterId === clusterId && w.name === action.service) || next.workloads.find((w) => w.clusterId === clusterId);
      const node = next.nodes.find((n) => n.id === action.nodeId) || next.nodes.find((n) => n.clusterId === clusterId && n.role === 'worker');
      let target = wl?.name || node?.name || clusterId;
      let impact = '';
      if (experiment === 'pod-kill' && wl) {
        const pod = next.pods.find((p) => p.workloadId === wl.id && p.ready) || next.pods.find((p) => p.workloadId === wl.id);
        if (pod) {
          pod.status = 'CrashLoopBackOff';
          pod.ready = false;
          pod.reason = 'ChaosKilled';
          pod.containers[0].ready = false;
          pod.containers[0].reason = 'ChaosKilled';
          pod.containers[0].exitCode = 137;
          pod.health.lastExitCode = 137;
          addLog(next, pod, 'chaos: pod killed by Game Day experiment (simulated)', 'warn');
          target = `${wl.name} / ${pod.name}`;
          impact = `${wl.namespace}/${pod.name} is down; the Deployment is one replica short.`;
        }
      } else if (experiment === 'bad-image' && wl) {
        wl.imageTag = 'v0.0.0-chaos';
        for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) {
          pod.status = 'ImagePullBackOff';
          pod.ready = false;
          pod.reason = 'ImagePullBackOff';
          pod.containers[0].state = 'waiting';
          pod.containers[0].reason = 'ImagePullBackOff';
          pod.containers[0].image = `${wl.image}:${wl.imageTag}`;
        }
        target = wl.name;
        impact = `${wl.namespace}/${wl.name} cannot pull v0.0.0-chaos; new pods will not start.`;
      } else if (experiment === 'node-drain' && node) {
        node.unschedulable = true;
        const movable = next.pods.filter((p) => p.nodeId === node.id);
        const targets = next.nodes.filter((n) => n.clusterId === node.clusterId && n.id !== node.id && n.role === 'worker' && !n.unschedulable);
        for (const pod of movable) {
          const t = targets.sort((a, b) => a.pods.length - b.pods.length)[0];
          if (!t) continue;
          node.pods = node.pods.filter((id) => id !== pod.id);
          t.pods.push(pod.id);
          pod.nodeId = t.id;
          pod.nodeName = t.name;
        }
        updateNodeUsage(next, node);
        target = node.name;
        impact = `${node.name} cordoned and drained; ${movable.length} pods rescheduled.`;
      }
      next.gameDays.unshift({
        id: `gd-${String(next.gameDays.length + 1).padStart(3, '0')}`,
        experiment,
        clusterId,
        target,
        impact,
        status: 'Running',
        startedAt: nowIso(next),
        note: action.note || 'Operator-initiated Game Day',
      });
      pushEvent(next, { type: 'Warning', reason: 'GameDayStarted', message: `Game Day: ${experiment} on ${target}. ${impact}`, clusterId, namespace: wl?.namespace || 'platform-system', workloadId: wl?.id, severity: 'warn' });
      pushAudit(next, 'maya.chen', 'game-day.start', target, `${experiment}: ${impact}`);
      refreshDerived(next);
      return next;
    }

    case 'START_ROLLOUT': {
      const next = clone(state);
      const regions = action.regions?.length ? action.regions : ['prod-use1'];
      const strategy = action.strategy || 'RollingUpdate';
      const tag = action.tag;
      let target = null;
      for (const clusterId of regions) {
        const wl = findWorkload(next, action.service, clusterId);
        if (!wl) continue;
        target = wl;
        wl.imageTag = tag;
        wl.revision += 1;
        wl.strategyState = { type: strategy, canaryPercent: strategy === 'Canary' ? 25 : null, paused: false };
        wl.revisions = wl.revisions.map((r) => ({ ...r, status: 'Superseded' }));
        wl.revisions.push({ revision: wl.revision, image: `${wl.image}:${tag}`, replicas: wl.replicas, templateHash: hashString(`${wl.id}:${tag}`).toString(16).slice(0, 10), changeCause: `rollout: ${action.service} ${tag}`, author: 'maya.chen', at: nowIso(next), status: 'Current' });
        for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) {
          pod.containers[0].image = `${wl.image}:${tag}`;
          if (tag.includes('bad')) {
            pod.status = 'CrashLoopBackOff';
            pod.ready = false;
            pod.reason = 'CrashLoopBackOff';
          } else {
            setPodHealthy(next, pod);
          }
        }
        if (strategy === 'Canary') spawnPod(next, wl);
        pushEvent(next, { type: 'Normal', reason: 'RolloutStarted', message: `Rollout started: ${action.service}:${tag} in ${clusterId}`, clusterId, namespace: wl.namespace, workloadId: wl.id });
      }
      const id = `roll-${String(next.rollouts.length + 1).padStart(3, '0')}`;
      const failed = tag.includes('bad');
      next.rollouts.unshift({
        id,
        service: action.service,
        workloadId: target?.id || null,
        strategy,
        status: failed ? 'Failed' : strategy === 'Canary' ? 'Progressing' : 'Succeeded',
        startedBy: 'maya.chen',
        startedAt: nowIso(next),
        currentStep: 1,
        steps: strategy === 'Canary' ? [25, 50, 100] : [100],
        targetRevision: target?.revision || 1,
        currentRevision: Math.max(1, (target?.revision || 1) - 1),
        regions,
        reason: failed ? 'Canary pods are crashlooping. Pause and roll back.' : 'Rollout started and healthy so far.',
        podsCreated: regions.length * (strategy === 'Canary' ? 1 : 2),
      });
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'rollout.start', `${action.service} / ${regions.join(',')}`, `${strategy} → ${tag}`);
      return next;
    }
    case 'PROMOTE_CANARY': {
      const next = clone(state);
      const roll = next.rollouts.find((r) => r.id === action.id);
      if (!roll) return state;
      const step = Math.min(roll.currentStep + 1, roll.steps.length);
      roll.currentStep = step;
      roll.canaryPercent = roll.steps[step - 1] || 100;
      roll.status = step >= roll.steps.length ? 'Succeeded' : 'Progressing';
      const wl = next.workloads.find((w) => w.id === roll.workloadId);
      if (wl) wl.strategyState = { ...wl.strategyState, canaryPercent: roll.canaryPercent, paused: false };
      if (roll.status === 'Succeeded' && wl) wl.status = 'Available';
      refreshDerived(next);
      return next;
    }
    case 'PAUSE_ROLLOUT': {
      const next = clone(state);
      const roll = next.rollouts.find((r) => r.id === action.id);
      if (roll) roll.status = 'Paused';
      return next;
    }
    case 'ABORT_ROLLOUT': {
      const next = clone(state);
      const roll = next.rollouts.find((r) => r.id === action.id);
      if (!roll) return state;
      roll.status = 'Aborted';
      const wl = next.workloads.find((w) => w.id === roll.workloadId);
      if (wl) completeRollback(next, wl, Math.max(1, wl.revision - 1), 'maya.chen');
      refreshDerived(next);
      return next;
    }

    case 'ROLLBACK_REVISION': {
      const next = clone(state);
      const wl = next.workloads.find((w) => w.id === action.id);
      if (!wl) return state;
      completeRollback(next, wl, action.revision, 'maya.chen');
      if (action.incidentId) {
        const inc = next.incidents.find((i) => i.id === action.incidentId);
        if (inc && inc.status === 'active') inc.phase = 'Mitigated';
      }
      refreshDerived(next);
      return next;
    }

    case 'CREATE_BACKUP': {
      const next = clone(state);
      const clusterId = action.clusterId || next.activeClusterId;
      const dataClass = action.dataClass || 'etcd';
      const policy =
        next.backups.policies.find((p) => p.id === action.policyId) ||
        next.backups.policies.find((p) => p.clusterId === clusterId && p.dataClass === dataClass) ||
        next.backups.policies.find((p) => p.clusterId === clusterId) ||
        next.backups.policies[0];
      const cluster = next.clusters.find((c) => c.id === (action.clusterId || policy?.clusterId)) || next.clusters[0];
      const id = `run-${String(next.backups.runs.length + 1).padStart(3, '0')}`;
      const run = {
        id,
        policyId: policy?.id || null,
        clusterId: cluster.id,
        dataClass,
        status: 'Succeeded',
        startedAt: nowIso(next),
        durationSec: 42 + (hashString(id) % 120),
        sizeBytes: 240_000_000 + (hashString(id) % 900) * 1_000_000,
        checksum: 'sha256:' + hashString(id).toString(16).repeat(8).slice(0, 64),
        verified: true,
        error: null,
      };
      next.backups.runs.unshift(run);
      next.backups.restorePoints.unshift({
        id: `rp-${String(next.backups.restorePoints.length + 1).padStart(3, '0')}`,
        clusterId: cluster.id,
        dataClass,
        scope: action.scope || ['*'],
        createdAt: nowIso(next),
        sizeBytes: run.sizeBytes,
        checksum: run.checksum,
        verified: true,
        immutable: true,
        restoreDrill: 'Not run',
        status: 'Available',
      });
      next.lastBackupAt = nowIso(next);
      if (policy) {
        policy.lastRunAt = nowIso(next);
        policy.lastSuccessAt = nowIso(next);
        policy.status = 'Healthy';
      }
      if (dataClass === 'etcd') cluster.lastEtcdSnapshot = nowIso(next);
      for (const alert of next.alerts) {
        if (alert.source === 'backup-controller' && alert.clusterId === cluster.id) alert.status = 'resolved';
      }
      pushEvent(next, { type: 'Normal', reason: 'SnapshotSaved', message: `Backup ${dataClass} completed for ${cluster.id} (${id})`, clusterId: cluster.id, namespace: 'platform-system' });
      pushAudit(next, 'maya.chen', 'backup.create', `${cluster.id} / ${dataClass}`, id);
      return next;
    }

    case 'VERIFY_BACKUP': {
      const next = clone(state);
      const rp = next.backups.restorePoints.find((r) => r.id === action.id);
      if (rp) {
        rp.verified = true;
        rp.restoreDrill = 'Passed';
      }
      pushAudit(next, 'maya.chen', 'backup.verify', action.id, 'Checksum verified');
      return next;
    }

    case 'RESTORE_BACKUP': {
      const next = clone(state);
      const wantedCluster = action.clusterId || null;
      const wantedClass = action.dataClass || null;
      const rp =
        next.backups.restorePoints.find((r) => r.id === action.id) ||
        next.backups.restorePoints.find((r) => (!wantedCluster || r.clusterId === wantedCluster) && (!wantedClass || r.dataClass === wantedClass)) ||
        next.backups.restorePoints[0];
      const clusterId = wantedCluster || rp?.clusterId || next.activeClusterId;
      const target = action.target || `${clusterId} / ${action.namespace || wantedClass || 'data'}`;
      const id = `restore-${String(next.backups.restores.length + 1).padStart(3, '0')}`;
      next.backups.restores.unshift({
        id,
        restorePointId: rp?.id || null,
        target,
        status: 'Succeeded',
        startedAt: nowIso(next),
        durationSec: 68 + (hashString(id) % 90),
        requestedBy: 'Maya Chen',
        verification: 'Passed',
      });
      if (action.namespace) {
        const ns = next.namespaces.find((n) => n.name === action.namespace && n.clusterId === clusterId);
        if (ns) ns.status = 'Active';
        for (const pod of next.pods.filter((p) => p.namespace === action.namespace && p.clusterId === clusterId)) setPodHealthy(next, pod);
      }
      if (action.etcd) {
        const cluster = next.clusters.find((c) => c.id === clusterId);
        if (cluster) {
          cluster.etcd = 'Healthy';
          cluster.apiLatency = 42;
          cluster.scheduler = 'Healthy';
        }
      }
      for (const alert of next.alerts) {
        if (alert.incidentId && ['inc-14', 'inc-15', 'inc-20'].includes(alert.incidentId)) alert.status = 'resolved';
      }
      pushEvent(next, { type: 'Normal', reason: 'RestoreCompleted', message: `Restore completed: ${target} from ${rp?.id}`, clusterId, namespace: action.namespace || 'platform-system' });
      pushAudit(next, 'maya.chen', 'restore.complete', target, `From ${rp?.id}; verification passed`);
      refreshDerived(next);
      return next;
    }

    case 'RUN_DR_DRILL': {
      const next = clone(state);
      const id = `drill-${String(next.backups.drills.length + 1).padStart(3, '0')}`;
      next.backups.drills.unshift({ id, name: action.name || 'Restore drill', status: 'Passed', ranAt: nowIso(next), rpoMinutes: 12, rtoMinutes: 38, score: 88 });
      pushAudit(next, 'maya.chen', 'dr.drill', action.name || 'Restore drill', 'Passed');
      return next;
    }

    case 'RENEW_CERT': {
      const next = clone(state);
      const cert = next.certificates?.find((c) => c.id === action.id) || next.certificates?.[0];
      if (cert) {
        cert.status = 'Valid';
        cert.expiresAt = nowIso(next, 90 * 86_400_000);
      }
      const wl = findWorkload(next, 'edge-proxy', 'edge-gru');
      if (wl) for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) setPodHealthy(next, pod);
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'certificate.renew', cert?.name || 'edge certificate', 'Renewed for 90 days');
      return next;
    }

    case 'SET_QUOTA': {
      const next = clone(state);
      const ns = next.namespaces.find((n) => n.id === action.id);
      if (!ns) return state;
      ns.quota = { ...ns.quota, ...action.quota };
      const wl = findWorkload(next, 'fraud-scorer', 'prod-apse1');
      if (wl) {
        wl.resources.requests = { cpu: '500m', memory: '512Mi' };
        for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) setPodHealthy(next, pod);
      }
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'quota.update', ns.name, JSON.stringify(ns.quota));
      return next;
    }

    case 'FAILOVER_REGION': {
      const next = clone(state);
      const cluster = next.clusters.find((c) => c.id === (action.clusterId || 'prod-use1'));
      if (cluster) {
        cluster.status = 'Degraded';
        cluster.apiLatency = 240;
      }
      for (const wl of next.workloads.filter((w) => w.name === 'checkout-api' && w.clusterId !== cluster?.id)) {
        for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) setPodHealthy(next, pod);
      }
      next.failover = { active: true, from: cluster?.id || 'prod-use1', to: ['prod-euw1', 'prod-apse1'], at: nowIso(next) };
      for (const alert of next.alerts) {
        if (alert.incidentId === 'inc-20') alert.status = 'resolved';
      }
      pushEvent(next, { type: 'Normal', reason: 'TrafficFailover', message: `Traffic shifted away from ${cluster?.id} to eu-west-1 and ap-southeast-1`, clusterId: cluster?.id, namespace: 'checkout' });
      pushAudit(next, 'maya.chen', 'region.failover', cluster?.id || 'prod-use1', 'Traffic shifted to healthy regions');
      refreshDerived(next);
      return next;
    }

    case 'CREATE_NAMESPACE': {
      const next = clone(state);
      const clusterId = action.clusterId || next.activeClusterId;
      if (!next.namespaces.some((n) => n.clusterId === clusterId && n.name === action.name)) {
        next.namespaces.push({ id: `ns-${clusterId}-${action.name}`, clusterId, name: action.name, team: action.team || 'Platform', labels: { 'kubernetes.io/metadata.name': action.name }, quota: { cpu: 16, memory: 32, pods: 40 }, used: { cpu: 0, memory: 0, pods: 0 }, status: 'Active' });
        pushEvent(next, { type: 'Normal', reason: 'NamespaceCreated', message: `Namespace ${action.name} created`, clusterId, namespace: action.name });
      }
      return next;
    }

    case 'APPLY_MANIFEST': {
      const next = clone(state);
      const manifest = action.manifest || {};
      const clusterId = action.clusterId || next.activeClusterId;
      const kind = manifest.kind;
      const name = manifest.metadata?.name;
      const nsName = manifest.metadata?.namespace || action.namespace || 'default';
      if (!kind || !name) return state;
      if (!next.namespaces.some((n) => n.clusterId === clusterId && n.name === nsName)) {
        next.namespaces.push({ id: `ns-${clusterId}-${nsName}`, clusterId, name: nsName, team: 'Platform', labels: {}, quota: { cpu: 16, memory: 32, pods: 40 }, used: { cpu: 0, memory: 0, pods: 0 }, status: 'Active' });
      }
      if (kind === 'Namespace') {
        if (!next.namespaces.some((n) => n.clusterId === clusterId && n.name === name)) {
          next.namespaces.push({ id: `ns-${clusterId}-${name}`, clusterId, name, team: manifest.metadata?.labels?.team || 'Platform', labels: manifest.metadata?.labels || {}, quota: { cpu: 16, memory: 32, pods: 40 }, used: { cpu: 0, memory: 0, pods: 0 }, status: 'Active' });
        }
      }
      if (kind === 'NetworkPolicy') {
        next.networkPolicies = next.networkPolicies || [];
        const existing = next.networkPolicies.find((p) => p.clusterId === clusterId && p.namespace === nsName && p.name === name);
        const policy = { id: `np-${clusterId}-${nsName}-${name}`, clusterId, namespace: nsName, name, podSelector: manifest.spec?.podSelector || {}, policyTypes: manifest.spec?.policyTypes || [], ingress: manifest.spec?.ingress || [], egress: manifest.spec?.egress || [], status: 'Active' };
        if (existing) Object.assign(existing, policy);
        else next.networkPolicies.push(policy);
      }
      if (kind === 'ResourceQuota') {
        const ns = next.namespaces.find((n) => n.clusterId === clusterId && n.name === (manifest.metadata?.namespace || nsName));
        const hard = manifest.spec?.hard || {};
        if (ns) {
          ns.quota = {
            cpu: Number.parseInt(String(hard['requests.cpu'] || ns.quota.cpu), 10),
            memory: Number.parseInt(String(hard['requests.memory'] || ns.quota.memory), 10),
            pods: Number.parseInt(String(hard.pods || ns.quota.pods), 10),
          };
        }
      }
      if (kind === 'ConfigMap') {
        next.configMaps = next.configMaps || [];
        const existing = next.configMaps.find((c) => c.clusterId === clusterId && c.namespace === nsName && c.name === name);
        if (existing) existing.data = manifest.data || {};
        else next.configMaps.push({ id: `cm-${clusterId}-${nsName}-${name}`, clusterId, namespace: nsName, name, data: manifest.data || {} });
      }
      if (kind === 'Service') {
        const selector = manifest.spec?.selector || {};
        const existing = next.services.find((s) => s.clusterId === clusterId && s.namespace === nsName && s.name === name);
        if (existing) {
          existing.selector = selector;
          existing.ports = (manifest.spec?.ports || []).map((p) => ({ port: p.port, targetPort: p.targetPort || p.port, protocol: p.protocol || 'TCP' }));
        } else {
          next.services.push({ id: `svc-${clusterId}-${name}`, clusterId, namespace: nsName, name, type: manifest.spec?.type || 'ClusterIP', selector, ports: (manifest.spec?.ports || []).map((p) => ({ port: p.port, targetPort: p.targetPort || p.port, protocol: p.protocol || 'TCP' })), endpoints: [], status: 'No endpoints' });
        }
      }
      if (kind === 'Deployment' || kind === 'StatefulSet') {
        const spec = manifest.spec || {};
        const container = spec.template?.spec?.containers?.[0] || {};
        const image = String(container.image || 'nginx:1.27');
        const repo = image.includes(':') ? image.slice(0, image.lastIndexOf(':')) : image;
        const tag = image.includes(':') ? image.slice(image.lastIndexOf(':') + 1) : 'latest';
        const replicas = Math.max(1, Number(spec.replicas || 1));
        const ports = (container.ports || []).map((p) => p.containerPort).filter(Boolean);
        const env = (container.env || []).map((e) => ({ name: e.name, value: String(e.value ?? '') }));
        const requests = container.resources?.requests || { cpu: '250m', memory: '256Mi' };
        const limits = container.resources?.limits || { cpu: '500m', memory: '512Mi' };
        const readiness = container.readinessProbe?.httpGet?.path || '/healthz';
        let wl = next.workloads.find((w) => w.clusterId === clusterId && w.namespace === nsName && w.name === name);
        if (!wl) {
          wl = {
            id: `wl-${clusterId}-${name}`,
            clusterId,
            namespace: nsName,
            name,
            kind: kind === 'StatefulSet' ? 'StatefulSet' : 'Deployment',
            team: manifest.metadata?.labels?.team || 'Platform',
            image: repo,
            imageTag: tag,
            digest: 'sha256:' + hashString(image).toString(16).repeat(8).slice(0, 64),
            replicas,
            readyReplicas: 0,
            availableReplicas: 0,
            updatedReplicas: 0,
            status: 'Progressing',
            revision: 1,
            revisions: [{ revision: 1, image, replicas, templateHash: hashString(`${name}:1`).toString(16).slice(0, 10), changeCause: 'kubectl apply', author: 'maya.chen', at: nowIso(next), status: 'Current' }],
            strategy: 'RollingUpdate',
            ports: ports.length ? ports : [8080],
            service: next.services.some((s) => s.selector?.app === (spec.selector?.matchLabels?.app || name)),
            serviceName: spec.selector?.matchLabels?.app || name,
            labels: { ...(spec.template?.metadata?.labels || {}), ...(manifest.metadata?.labels || {}) },
            selector: spec.selector?.matchLabels || { app: name },
            serviceSelector: { app: spec.selector?.matchLabels?.app || name },
            env,
            resources: { requests, limits },
            probes: { liveness: { path: readiness, port: ports[0] || 8080, initialDelay: 15, period: 10, timeout: 2, failureThreshold: 3 }, readiness: { path: readiness, port: ports[0] || 8080, initialDelay: 5, period: 5, timeout: 2, failureThreshold: 3 }, startup: { path: readiness, port: ports[0] || 8080, initialDelay: 0, period: 5, timeout: 2, failureThreshold: 30 } },
            hpa: false,
            hpaState: { min: replicas, max: Math.max(replicas, 10), current: replicas, targetCPU: 65 },
            strategyState: { type: 'RollingUpdate', canaryPercent: null, paused: false },
            createdAt: nowIso(next),
            updatedAt: nowIso(next),
            changeFreeze: false,
            knownBadRevision: null,
            knownGoodRevision: null,
          };
          next.workloads.push(wl);
          for (let i = 0; i < replicas; i += 1) spawnPod(next, wl);
          pushEvent(next, { type: 'Normal', reason: 'DeploymentCreated', message: `Deployment ${nsName}/${name} created`, clusterId, namespace: nsName, workloadId: wl.id });
        } else {
          wl.image = repo;
          wl.imageTag = tag;
          wl.replicas = replicas;
          wl.env = env;
          wl.resources = { requests, limits };
          wl.probes.readiness.path = readiness;
          wl.revision += 1;
          wl.revisions = wl.revisions.map((r) => ({ ...r, status: 'Superseded' }));
          wl.revisions.push({ revision: wl.revision, image, replicas, templateHash: hashString(`${name}:${next.tick}`).toString(16).slice(0, 10), changeCause: 'kubectl apply', author: 'maya.chen', at: nowIso(next), status: 'Current' });
          const pods = next.pods.filter((p) => p.workloadId === wl.id);
          if (replicas > pods.length) for (let i = pods.length; i < replicas; i += 1) spawnPod(next, wl);
          else if (replicas < pods.length) pods.slice(replicas).forEach((p) => removePod(next, p, 'Scaled down'));
          for (const pod of next.pods.filter((p) => p.workloadId === wl.id)) {
            pod.containers[0].image = image;
            setPodHealthy(next, pod);
          }
          pushEvent(next, { type: 'Normal', reason: 'Configured', message: `${kind} ${nsName}/${name} configured`, clusterId, namespace: nsName, workloadId: wl.id });
        }
      }
      refreshDerived(next);
      pushAudit(next, 'maya.chen', 'kubectl.apply', `${kind}/${nsName}/${name}`, 'Applied manifest');
      return next;
    }

    case 'DOCKER_RUN': {
      const next = clone(state);
      const id = hashString(`${action.name}:${next.tick}`).toString(16).slice(0, 12);
      next.docker.containers.unshift({
        id,
        name: action.name || `container-${next.docker.containers.length + 1}`,
        image: action.image || 'nginx:1.27',
        status: 'Up 1 second',
        ports: action.ports || '',
        created: '1 second ago',
        health: 'starting',
        exitCode: 0,
      });
      if (!next.docker.images.includes(action.image)) next.docker.images.unshift(action.image);
      pushAudit(next, 'maya.chen', 'docker.run', action.image || 'nginx:1.27', id);
      return next;
    }
    case 'DOCKER_STOP': {
      const next = clone(state);
      const c = next.docker.containers.find((x) => x.name === action.name || x.id === action.name || x.id.startsWith(action.name));
      if (c) {
        c.status = 'Exited (0) 1 second ago';
        c.health = 'stopped';
      }
      return next;
    }
    case 'DOCKER_RM': {
      const next = clone(state);
      next.docker.containers = next.docker.containers.filter((x) => !(x.name === action.name || x.id === action.name || x.id.startsWith(action.name)));
      return next;
    }
    case 'DOCKER_BUILD': {
      const next = clone(state);
      if (!next.docker.images.includes(action.image)) next.docker.images.unshift(action.image);
      if (!next.images.some((i) => `${i.repo}:${i.tag}` === action.image)) {
        const [repo, tag] = action.image.split(':');
        next.images.unshift({
          id: `img-${hashString(action.image)}`,
          repo,
          tag: tag || 'latest',
          digest: 'sha256:' + hashString(action.image).toString(16).repeat(8).slice(0, 64),
          size: 42_000_000,
          layers: [],
          builtAt: nowIso(next),
          pulled: 1,
          team: 'Platform',
          severity: 'clean',
          scanStatus: 'Clean',
          findings: [],
          deployable: true,
        });
      }
      pushAudit(next, 'maya.chen', 'docker.build', action.image, 'Local build completed');
      return next;
    }
    case 'REGISTRY_PULL': {
      const next = clone(state);
      if (!next.docker.images.includes(action.image)) next.docker.images.unshift(action.image);
      const img = next.images.find((i) => `${i.repo}:${i.tag}` === action.image);
      if (img) img.pulled += 1;
      return next;
    }

    case 'TOGGLE_CHANGE_FREEZE': {
      const next = clone(state);
      const freeze = next.changeFreezes.find((f) => f.id === action.id);
      if (freeze) freeze.active = !freeze.active;
      return next;
    }

    default:
      return state;
  }
}

export function makeInitialState() {
  return createInitialState();
}

export { SIM_VERSION };
