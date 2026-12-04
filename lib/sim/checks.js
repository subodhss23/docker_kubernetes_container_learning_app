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
  return Number.parseFloat(s);
}

function matches(state, check) {
  return state.workloads.filter(
    (w) => (!check.workload || w.name === check.workload) && (!check.clusterId || w.clusterId === check.clusterId) && (!check.namespace || w.namespace === check.namespace)
  );
}

function pass(detail) {
  return { passed: true, detail };
}

function fail(detail) {
  return { passed: false, detail };
}

export function evaluateCheck(state, check, commandHistory = []) {
  if (!check) return fail('No check defined.');
  if (check.type === 'command') {
    const re = new RegExp(check.pattern || '.', 'i');
    const hits = commandHistory.filter((line) => re.test(line));
    return hits.length ? pass(`Command seen: ${hits[hits.length - 1]}`) : fail(`Run a command matching: ${check.pattern}`);
  }

  if (check.type !== 'state') return fail(`Unknown check type: ${check.type}`);

  switch (check.predicate) {
    case 'workload-ready': {
      const wls = matches(state, check);
      if (!wls.length) return fail(`Workload not found: ${check.workload || 'any'}`);
      const bad = wls.filter((w) => w.readyReplicas < w.replicas || w.replicas === 0 || !['Available', 'Succeeded'].includes(w.status));
      return bad.length
        ? fail(`${bad.map((w) => `${w.clusterId}/${w.name}: ${w.readyReplicas}/${w.replicas} ready (${w.status})`).join(' · ')}`)
        : pass(`${wls.map((w) => `${w.clusterId}/${w.name}: ${w.readyReplicas}/${w.replicas} ready`).join(' · ')}`);
    }
    case 'workload-replicas': {
      const wls = matches(state, check);
      return wls.some((w) => w.replicas === Number(check.replicas))
        ? pass(`Replicas = ${check.replicas}`)
        : fail(`Expected ${check.replicas} replicas; found ${wls.map((w) => `${w.clusterId}:${w.replicas}`).join(', ') || 'none'}`);
    }
    case 'workload-image': {
      const wls = matches(state, check);
      const good = wls.filter((w) => w.imageTag === check.tag);
      return good.length === wls.length && wls.length
        ? pass(`Image tag is ${check.tag}`)
        : fail(`Expected ${check.tag}; found ${wls.map((w) => `${w.clusterId}:${w.imageTag}`).join(', ') || 'none'}`);
    }
    case 'workload-env': {
      const wls = matches(state, check);
      const values = wls.map((w) => ({ w, env: w.env.find((e) => e.name === check.name) }));
      if (check.notValue) {
        const bad = values.filter((v) => v.env && v.env.value === check.notValue);
        return bad.length ? fail(`${check.name} is still ${check.notValue}`) : pass(`${check.name} is no longer ${check.notValue}`);
      }
      const good = values.filter((v) => v.env && v.env.value === check.value);
      return good.length === values.length && values.length ? pass(`${check.name}=${check.value}`) : fail(`${check.name} is not ${check.value}`);
    }
    case 'workload-requests': {
      const wls = matches(state, check);
      if (!wls.length) return fail('Workload not found');
      const bad = wls.filter((w) => {
        const cpu = cpuToMilli(w.resources.requests.cpu);
        const mem = memToMi(w.resources.requests.memory);
        return (check.maxCpu && cpu > cpuToMilli(check.maxCpu)) || (check.maxMemory && mem > memToMi(check.maxMemory)) || (check.minCpu && cpu < cpuToMilli(check.minCpu));
      });
      return bad.length
        ? fail(`Requests too large: ${bad.map((w) => `${w.clusterId}: cpu=${w.resources.requests.cpu} mem=${w.resources.requests.memory}`).join(' · ')}`)
        : pass(`Requests within target: ${wls.map((w) => `${w.clusterId}: ${w.resources.requests.cpu}/${w.resources.requests.memory}`).join(' · ')}`);
    }
    case 'workload-limits': {
      const wls = matches(state, check);
      const bad = wls.filter((w) => memToMi(w.resources.limits.memory) < memToMi(check.minMemory || '0Mi'));
      return bad.length ? fail(`Memory limit still too low: ${bad.map((w) => `${w.clusterId}:${w.resources.limits.memory}`).join(', ')}`) : pass(`Memory limit meets ${check.minMemory}`);
    }
    case 'workload-probe': {
      const wls = matches(state, check);
      const bad = wls.filter((w) => w.probes?.[check.probe || 'readiness']?.path !== check.path);
      return bad.length ? fail(`${check.probe || 'readiness'} path is not ${check.path}`) : pass(`${check.probe || 'readiness'} path is ${check.path}`);
    }
    case 'service-selector': {
      const svc = state.services.find((s) => s.name === check.service && (!check.clusterId || s.clusterId === check.clusterId));
      if (!svc) return fail('Service not found');
      const ok = Object.entries(check.selector || {}).every(([k, v]) => svc.selector?.[k] === v);
      return ok ? pass(`Selector ${JSON.stringify(check.selector)}`) : fail(`Selector is ${JSON.stringify(svc.selector)}`);
    }
    case 'service-endpoints': {
      const svc = state.services.find((s) => s.name === check.service && (!check.clusterId || s.clusterId === check.clusterId));
      if (!svc) return fail('Service not found');
      return svc.endpoints.length > 0 ? pass(`${svc.endpoints.length} endpoint(s)`) : fail('Service has no endpoints');
    }
    case 'network-policy-absent': {
      const found = (state.networkPolicies || []).some((p) => p.id === check.id);
      return found ? fail('Policy still exists') : pass('Policy removed');
    }
    case 'node-ready': {
      const nodes = state.nodes.filter((n) => !check.clusterId || n.clusterId === check.clusterId);
      const bad = nodes.filter((n) => n.status !== 'Ready');
      return bad.length ? fail(`${bad.length} node(s) NotReady: ${bad.map((n) => n.name).slice(0, 2).join(', ')}`) : pass('All nodes Ready');
    }
    case 'node-disk-clear': {
      const bad = state.nodes.filter((n) => (!check.clusterId || n.clusterId === check.clusterId) && n.diskPressure);
      return bad.length ? fail(`${bad.length} node(s) still under disk pressure`) : pass('No disk pressure');
    }
    case 'namespace-active': {
      const ns = state.namespaces.find((n) => n.name === check.namespace && (!check.clusterId || n.clusterId === check.clusterId));
      if (!ns) return fail('Namespace not found');
      return ns.status === 'Active' ? pass('Namespace Active') : fail(`Namespace is ${ns.status}`);
    }
    case 'backup-age': {
      const policy = state.backups.policies.find((p) => p.clusterId === check.clusterId && p.dataClass === check.dataClass);
      if (!policy) return fail('Backup policy not found');
      const ageH = (Date.parse(state.clock) - Date.parse(policy.lastSuccessAt)) / 3_600_000;
      return ageH <= (check.maxHours || 1) ? pass(`Last success ${ageH.toFixed(1)}h ago`) : fail(`Last success ${ageH.toFixed(1)}h ago (target ≤ ${check.maxHours || 1}h)`);
    }
    case 'backup-verified': {
      const rp = state.backups.restorePoints.filter((r) => (!check.clusterId || r.clusterId === check.clusterId) && (!check.dataClass || r.dataClass === check.dataClass) && r.verified);
      return rp.length ? pass(`${rp.length} verified restore point(s)`) : fail('No verified restore point');
    }
    case 'restore-exists': {
      const found = state.backups.restores.find((r) => r.status === 'Succeeded' && (!check.namespace || r.target.includes(check.namespace)) && (!check.clusterId || r.target.includes(check.clusterId) || true));
      return found ? pass(`Restore ${found.id} succeeded`) : fail('No successful restore recorded');
    }
    case 'cluster-etcd': {
      const cluster = state.clusters.find((c) => c.id === check.clusterId);
      if (!cluster) return fail('Cluster not found');
      return cluster.etcd === (check.value || 'Healthy') ? pass(`etcd is ${cluster.etcd}`) : fail(`etcd is ${cluster.etcd}`);
    }
    case 'cert-valid': {
      const cert = (state.certificates || []).find((c) => (!check.id || c.id === check.id));
      if (!cert) return fail('Certificate not found');
      return cert.status === 'Valid' ? pass(`${cert.name} valid`) : fail(`${cert.name} is ${cert.status}`);
    }
    case 'image-severity': {
      const img = state.images.find((i) => i.repo === check.repo);
      if (!img) return fail('Image not found');
      if (check.not) return img.severity === check.not ? fail(`Image is still ${img.severity}`) : pass(`Image severity is ${img.severity}`);
      return img.severity === check.value ? pass(`Image severity is ${img.severity}`) : fail(`Image severity is ${img.severity}`);
    }
    case 'revision': {
      const wls = matches(state, check);
      const bad = wls.filter((w) => w.revision < (check.min || 1) || (check.exact && w.revision !== check.exact));
      return bad.length ? fail(`Revision is ${bad.map((w) => w.revision).join(', ')}; expected ${check.exact || `≥ ${check.min}`}`) : pass(`Revision ${wls.map((w) => w.revision).join(', ')}`);
    }
    case 'hpa-current': {
      const wls = matches(state, check);
      const w = wls[0];
      if (!w) return fail('Workload not found');
      return w.hpaState.current >= (check.min || 1) ? pass(`HPA at ${w.hpaState.current}`) : fail(`HPA at ${w.hpaState.current}; expected ≥ ${check.min}`);
    }
    case 'failover-active': {
      return state.failover?.active ? pass(`Traffic failed over from ${state.failover.from}`) : fail('Failover not active');
    }
    case 'incident-resolved': {
      const inc = state.incidents.find((i) => i.id === check.id);
      return inc?.status === 'resolved' ? pass('Incident resolved') : fail('Incident is not resolved');
    }
    case 'alert-resolved': {
      const a = state.alerts.find((x) => x.id === check.id);
      return a?.status === 'resolved' ? pass('Alert resolved') : fail('Alert still firing');
    }
    case 'pods-healthy': {
      const pods = state.pods.filter((p) => (!check.clusterId || p.clusterId === check.clusterId) && (!check.namespace || p.namespace === check.namespace));
      const bad = pods.filter((p) => !p.ready);
      return bad.length ? fail(`${bad.length} pod(s) not ready`) : pass(`${pods.length} pods ready`);
    }
    default:
      return fail(`Unknown predicate: ${check.predicate}`);
  }
}

export function evaluateChecks(state, checks, history) {
  return (checks || []).map((check) => ({
    ...check,
    ...evaluateCheck(state, check, history),
  }));
}

export function allChecksPass(state, checks, history) {
  return (checks || []).every((check) => evaluateCheck(state, check, history).passed);
}
