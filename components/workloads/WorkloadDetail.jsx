'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { stringify as yamlStringify } from 'yaml';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { TimeSeries } from '@/components/charts/Charts';
import { getLogs, healthTimeline, revisionDiff, seriesFor } from '@/lib/sim/selectors';
import { relTime } from '@/lib/format';

const TABS = ['Overview', 'Pods', 'Health', 'Revisions', 'Logs', 'Metrics', 'YAML', 'Config'];

export default function WorkloadDetail({ clusterId, namespace, name }) {
  const sim = useSim();
  const { state, isPro, apply, toast, showPaywall } = sim;
  const [tab, setTab] = useState('Overview');
  const [scaleOpen, setScaleOpen] = useState(false);
  const [replicas, setReplicas] = useState(1);
  const [rollbackOpen, setRollbackOpen] = useState(false);
  const [targetRevision, setTargetRevision] = useState(1);
  const [deletePod, setDeletePod] = useState(null);
  const [logLevel, setLogLevel] = useState('all');
  const [logPrevious, setLogPrevious] = useState(false);
  const [logSearch, setLogSearch] = useState('');

  const wl = state.workloads.find((w) => w.clusterId === clusterId && w.namespace === namespace && w.name === name);
  const pods = state.pods.filter((p) => p.workloadId === wl?.id);
  const service = state.services.find((s) => s.clusterId === clusterId && s.namespace === namespace && s.name === name);
  const logs = useMemo(() => getLogs(state, { clusterId, namespace, service: name, level: logLevel, previous: logPrevious, search: logSearch, limit: 90 }), [state, clusterId, namespace, name, logLevel, logPrevious, logSearch]);
  const history = wl?.revisions || [];
  const current = history.find((r) => r.revision === wl?.revision);
  const previous = history.find((r) => r.revision === (wl?.revision || 1) - 1);
  const diff = revisionDiff(previous, current);
  const deployments = state.workloads.filter((w) => w.clusterId === clusterId);

  if (!wl) {
    return (
      <div className="page">
        <div className="empty"><Icon name="workload" className="empty-icon" /><h3>Workload not found</h3><p>It may have been deleted, or the cluster context changed. Head back to the inventory.</p><Link href="/ops/workloads" className="btn btn-primary">Back to workloads</Link></div>
      </div>
    );
  }

  function doScale() {
    const n = Number(replicas);
    if (!Number.isFinite(n) || n < 0 || n > 50) {
      toast({ title: 'Invalid replica count', message: 'Use an integer between 0 and 50.', type: 'error' });
      return;
    }
    apply({ type: 'SCALE_WORKLOAD', id: wl.id, replicas: n });
    setScaleOpen(false);
    toast({ title: 'Scale applied', message: `${wl.name} → ${n} replicas in ${clusterId}. The pods are on their way.`, type: 'success' });
  }

  function restart() {
    if (!isPro) {
      showPaywall('Rollout restart');
      return;
    }
    apply({ type: 'SET_IMAGE', id: wl.id, tag: wl.imageTag });
    toast({ title: 'Rollout restarted', message: 'A new revision was created and the pods are rolling.', type: 'info' });
  }

  function rollback() {
    if (!isPro) {
      showPaywall('Revision rollback');
      return;
    }
    apply({ type: 'ROLLBACK_REVISION', id: wl.id, revision: Number(targetRevision) });
    setRollbackOpen(false);
    toast({ title: 'Rollback applied', message: `${wl.name} restored to revision ${targetRevision}. Verify the pods, not the toast.`, type: 'success' });
  }

  function confirmDeletePod() {
    apply({ type: 'DELETE_RESOURCE', resource: 'pod', id: deletePod.id });
    setDeletePod(null);
    toast({ title: 'Pod deleted', message: `${deletePod.name} will be recreated by the ReplicaSet.`, type: 'warn' });
  }

  const yaml = yamlStringify({
    apiVersion: 'apps/v1',
    kind: wl.kind,
    metadata: { name: wl.name, namespace: wl.namespace, labels: wl.labels, annotations: { 'deployment.kubernetes.io/revision': String(wl.revision) } },
    spec: {
      replicas: wl.replicas,
      selector: { matchLabels: wl.selector },
      strategy: { type: wl.strategy },
      template: { metadata: { labels: wl.labels }, spec: { containers: [{ name: wl.name, image: `${wl.image}:${wl.imageTag}`, ports: wl.ports.map((p) => ({ containerPort: p })), env: wl.env, resources: wl.resources, readinessProbe: { httpGet: { path: wl.probes.readiness.path, port: wl.probes.readiness.port } } }] } },
    },
  });

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link href="/ops/workloads" className="back-link"><Icon name="arrowRight" size={12} style={{ transform: 'rotate(180deg)' }} /> Workloads</Link>
          <div className="row" style={{ marginTop: 8 }}><h1 style={{ fontSize: 'clamp(24px,3vw,36px)' }}>{wl.name}</h1><span className={`status ${wl.status === 'Available' ? 'healthy' : wl.status === 'Progressing' ? 'degraded' : 'critical'}`}><span className="dot" />{wl.status}</span></div>
          <div className="sub"><span className="mono">{wl.clusterId}</span> / <span className="mono">{wl.namespace}</span> · {wl.kind} · {wl.team} · rev {wl.revision} · updated {relTime(wl.updatedAt, Date.parse(state.clock))}</div>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => { setReplicas(wl.replicas); setScaleOpen(true); }}><Icon name="scale" size={14} /> Scale</button>
          <button className="btn" onClick={restart}><Icon name="refresh" size={14} /> Restart</button>
          <button className="btn" onClick={() => { setTargetRevision(Math.max(1, wl.revision - 1)); setRollbackOpen(true); }}><Icon name="rollback" size={14} /> Rollback</button>
        </div>
      </div>

      <div className="workload-stats">
        <div className="panel mini-summary"><span>Ready</span><b>{wl.readyReplicas}/{wl.replicas}</b><em>{pods.filter((p) => p.ready).length} pods passing</em></div>
        <div className="panel mini-summary"><span>Restarts</span><b>{pods.reduce((a, p) => a + p.restarts, 0)}</b><em>across {pods.length} pods</em></div>
        <div className="panel mini-summary"><span>Image</span><b className="mono" style={{ fontSize: 13 }}>{wl.imageTag}</b><em>{wl.digest.slice(0, 22)}…</em></div>
        <div className="panel mini-summary"><span>CPU request</span><b>{wl.resources.requests.cpu}</b><em>limit {wl.resources.limits.cpu}</em></div>
        <div className="panel mini-summary"><span>Memory</span><b>{wl.resources.requests.memory}</b><em>limit {wl.resources.limits.memory}</em></div>
        <div className="panel mini-summary"><span>Service</span><b>{service ? service.endpoints.length : 0}</b><em>{service ? (service.endpoints.length ? 'endpoints' : 'no endpoints') : 'none'}</em></div>
      </div>

      <div className="tabs" role="tablist" aria-label="Workload views">
        {TABS.map((t) => <button key={t} className="tab" data-active={tab === t} onClick={() => setTab(t)} role="tab" aria-selected={tab === t}>{t}</button>)}
      </div>

      {tab === 'Overview' ? (
        <div className="grid grid-12" style={{ marginTop: 14 }}>
          <section className="panel col-8">
            <div className="panel-head"><div className="panel-title"><h3>Ownership chain</h3><span className="unit">deployment → replicaset → pods</span></div></div>
            <div className="panel-body">
              <div className="owner-chain">
                <div className="owner-node"><span className="tag">Deployment</span><b>{wl.name}</b><em>rev {wl.revision}</em></div>
                <span className="owner-arrow">→</span>
                <div className="owner-node"><span className="tag">ReplicaSet</span><b>{wl.name}-{(current?.templateHash || '7d9c8f6b5').slice(0, 10)}</b><em>{wl.replicas} desired</em></div>
                <span className="owner-arrow">→</span>
                <div className="owner-node"><span className="tag">Pods</span><b>{pods.length} objects</b><em>{wl.readyReplicas} ready</em></div>
              </div>
              <div className="sitrep-grid" style={{ marginTop: 16 }}>
                <div><span className="mono-label">Strategy</span><p>{wl.strategy} {wl.strategyState?.canaryPercent ? `· ${wl.strategyState.canaryPercent}% canary` : ''}</p></div>
                <div><span className="mono-label">HPA</span><p>{wl.hpa ? `${wl.hpaState.min}–${wl.hpaState.max} replicas · target ${wl.hpaState.targetCPU}% CPU · current ${wl.hpaState.current}` : 'not configured'}</p></div>
                <div><span className="mono-label">Labels</span><p className="mono">{Object.entries(wl.labels || {}).map(([k, v]) => `${k}=${v}`).join(' · ')}</p></div>
                <div><span className="mono-label">Service</span><p>{service ? `${service.name} · ${service.type} · ${service.endpoints.length} endpoints` : 'none'}</p></div>
              </div>
            </div>
          </section>
          <section className="panel col-4">
            <div className="panel-head"><div className="panel-title"><h3>Latest revision</h3></div><button className="panel-link" onClick={() => setTab('Revisions')}>History</button></div>
            <div className="panel-body">
              <div className="posture-line"><span>revision</span><b>{wl.revision}</b></div>
              <div className="posture-line"><span>image</span><b className="mono tiny">{current?.image}</b></div>
              <div className="posture-line"><span>change cause</span><b>{current?.changeCause}</b></div>
              <div className="posture-line"><span>author</span><b>{current?.author}</b></div>
              <div className="posture-line"><span>when</span><b>{relTime(current?.at, Date.parse(state.clock))}</b></div>
              <div className="divider" />
              <div className="mono-label">Diff vs previous</div>
              <div className="stack" style={{ gap: 4, marginTop: 6 }}>{diff.map((d) => <div className={`diff-row ${d.changed ? 'changed' : ''}`} key={d.field}><span>{d.field}</span><code>{d.changed ? `${d.from} → ${d.to}` : d.to}</code></div>)}</div>
            </div>
          </section>
          <section className="panel col-12">
            <div className="panel-head"><div className="panel-title"><h3>Recent events</h3></div></div>
            <div className="panel-body flush">
              {state.events.filter((e) => e.workloadId === wl.id).slice(0, 6).map((e) => <div className="event-row" key={e.id}><span className={`event-icon ${e.severity}`}><Icon name={e.severity === 'warn' ? 'alert' : 'check'} size={11} /></span><span className="event-time mono">{new Date(e.ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })}</span><span className="event-reason">{e.reason}</span><span className="event-msg">{e.message}</span></div>)}
              {!state.events.some((e) => e.workloadId === wl.id) ? <div className="table-empty">No workload events in the window.</div> : null}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'Pods' ? (
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><div className="panel-title"><h3>Pods</h3><span className="unit">{pods.length}</span></div></div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Pod</th><th>Ready</th><th>Status</th><th>Restarts</th><th>Node</th><th>IP</th><th>Age</th><th className="right">Action</th></tr></thead>
              <tbody>{pods.map((p) => <tr key={p.id}><td><span className="name mono">{p.name}</span><span className="sub">{p.containers[0]?.image}</span></td><td className={`mono ${p.ready ? 'status healthy' : 'status critical'}`}>{p.ready ? '1/1' : '0/1'}</td><td><span className={`status ${p.ready ? 'healthy' : 'critical'}`}><span className="dot" />{p.status}</span></td><td className="mono">{p.restarts}</td><td className="mono tiny">{p.nodeName?.split('.')[0] || '—'}</td><td className="mono tiny">{p.ip || '—'}</td><td className="mono">{relTime(p.startedAt, Date.parse(state.clock))}</td><td className="right"><button className="btn btn-sm btn-danger" onClick={() => setDeletePod(p)}>Delete</button></td></tr>)}</tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'Health' ? (
        <div className="grid grid-12" style={{ marginTop: 14 }}>
          <section className="panel col-7">
            <div className="panel-head"><div className="panel-title"><h3>Container health timeline</h3><span className="unit">probes / restarts / OOM</span></div></div>
            <div className="panel-body stack">
              {pods.map((p) => {
                const points = healthTimeline(state, p);
                return (
                  <div className="health-row" key={p.id}>
                    <div className="health-meta"><b className="mono">{p.name.slice(0, 34)}</b><span>{p.status} · {p.restarts} restarts · exit {p.health.lastExitCode}</span></div>
                    <div className="health-track">{points.map((pt, i) => <span key={i} className={pt.oom ? 'oom' : pt.probe === 'fail' ? 'fail' : pt.restarts ? 'restart' : 'ok'} title={`${new Date(pt.t).toLocaleTimeString('en-GB', { timeZone: 'UTC' })} · probe ${pt.probe}`} />)}</div>
                    <div className="health-probes">
                      {p.health.probes.slice(0, 3).map((probe) => <span key={probe.type} className={probe.lastResult === 'pass' ? 'pass' : probe.lastResult === 'fail' ? 'fail' : ''}>{probe.type}: {probe.lastResult}</span>)}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="panel col-5">
            <div className="panel-head"><div className="panel-title"><h3>Probe configuration</h3></div></div>
            <div className="panel-body">
              {['liveness', 'readiness', 'startup'].map((type) => (
                <div className="probe-block" key={type}>
                  <div className="spread"><b className="mono">{type}</b><span className="badge ghost">httpGet</span></div>
                  <dl className="kv" style={{ marginTop: 6 }}>
                    <dt>path</dt><dd className="mono">{wl.probes[type].path}</dd>
                    <dt>port</dt><dd className="mono">{wl.probes[type].port}</dd>
                    <dt>period</dt><dd>{wl.probes[type].period}s</dd>
                    <dt>failure</dt><dd>{wl.probes[type].failureThreshold} consecutive</dd>
                  </dl>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'Revisions' ? (
        <div className="grid grid-12" style={{ marginTop: 14 }}>
          <section className="panel col-7">
            <div className="panel-head"><div className="panel-title"><h3>Revision history</h3><span className="unit">{history.length}</span></div></div>
            <div className="panel-body flush">
              <table className="data-table">
                <thead><tr><th>Rev</th><th>Image</th><th>Change cause</th><th>Status</th><th>Age</th><th /></tr></thead>
                <tbody>{[...history].reverse().map((r) => <tr key={r.revision}><td className="mono">{r.revision}</td><td className="mono tiny">{r.image}</td><td>{r.changeCause}</td><td><span className={`badge ${r.status === 'Current' ? 'lime' : 'ghost'}`}>{r.status}</span></td><td className="mono">{relTime(r.at, Date.parse(state.clock))}</td><td><button className="btn btn-sm btn-ghost" onClick={() => { setTargetRevision(r.revision); setRollbackOpen(true); }} disabled={r.status === 'Current'}>Rollback</button></td></tr>)}</tbody>
              </table>
            </div>
          </section>
          <section className="panel col-5">
            <div className="panel-head"><div className="panel-title"><h3>Diff</h3><span className="unit">current vs previous</span></div></div>
            <div className="panel-body"><div className="stack" style={{ gap: 5 }}>{diff.map((d) => <div className={`diff-row ${d.changed ? 'changed' : ''}`} key={d.field}><span>{d.field}</span><code>{d.changed ? `${d.from} → ${d.to}` : d.to}</code></div>)}</div></div>
          </section>
        </div>
      ) : null}

      {tab === 'Logs' ? (
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><div className="panel-title"><h3>Logs</h3><span className="unit">{logs.length} lines</span></div><div className="panel-tools"><select className="select" style={{ width: 100, minHeight: 28, fontSize: 10 }} value={logLevel} onChange={(e) => setLogLevel(e.target.value)}><option value="all">all levels</option><option value="info">info</option><option value="warn">warn</option><option value="error">error</option></select><button className={`btn btn-sm ${logPrevious ? 'btn-primary' : ''}`} onClick={() => setLogPrevious((v) => !v)}>--previous</button></div></div>
          <div className="panel-body" style={{ paddingBottom: 8 }}><div className="search-input"><Icon name="search" /><input className="input" placeholder="Search log lines…" value={logSearch} onChange={(e) => setLogSearch(e.target.value)} /></div></div>
          <div className="log-table" role="region" aria-label="Workload logs" tabIndex={0}>
            {logs.map((l) => <div className={`log-line ${l.level}`} key={l.id}><span className="mono ll-time">{new Date(l.ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' })}</span><span className={`ll-level ${l.level}`}>{l.level.toUpperCase()}</span><span className="mono ll-pod">{l.podName?.slice(0, 22)}</span><span className="ll-msg">{l.message}</span></div>)}
            {!logs.length ? <div className="table-empty">No log lines match. For a crashlooping pod, try `--previous`.</div> : null}
          </div>
        </section>
      ) : null}

      {tab === 'Metrics' ? (
        <div className="grid grid-12" style={{ marginTop: 14 }}>
          <section className="panel col-6"><div className="panel-head"><div className="panel-title"><h3>CPU / memory</h3><span className="unit">{state.timeRange}</span></div></div><div className="panel-body" style={{ paddingTop: 8 }}><TimeSeries series={[{ id: 'cpu', label: 'CPU', data: seriesFor(state, { metric: 'cpu', service: name, clusterId, range: state.timeRange }), color: 'var(--lime)' }, { id: 'mem', label: 'Memory', data: seriesFor(state, { metric: 'memory', service: name, clusterId, range: state.timeRange }), color: 'var(--ice)' }]} height={200} format={(v) => `${Math.round(v * 100)}%`} /></div></section>
          <section className="panel col-6"><div className="panel-head"><div className="panel-title"><h3>Restarts</h3><span className="unit">per pod average</span></div></div><div className="panel-body" style={{ paddingTop: 8 }}><TimeSeries series={[{ id: 'restarts', label: 'Restarts / pod', data: seriesFor(state, { metric: 'restarts', service: name, clusterId, range: state.timeRange }), color: 'var(--amber)' }]} height={200} format={(v) => v.toFixed(2)} /></div></section>
        </div>
      ) : null}

      {tab === 'YAML' ? (
        <section className="panel" style={{ marginTop: 14 }}><div className="panel-head"><div className="panel-title"><h3>Manifest</h3><span className="unit">rendered</span></div><button className="btn btn-sm" onClick={() => navigator.clipboard?.writeText(yaml)}><Icon name="copy" size={12} /> Copy</button></div><div className="panel-body"><pre className="code yaml-code">{yaml}</pre></div></section>
      ) : null}

      {tab === 'Config' ? (
        <div className="grid grid-12" style={{ marginTop: 14 }}>
          <section className="panel col-6"><div className="panel-head"><div className="panel-title"><h3>Environment</h3></div></div><div className="panel-body"><dl className="kv">{wl.env.map((e) => <><dt>{e.name}</dt><dd className="mono">{e.value}</dd></>)}</dl></div></section>
          <section className="panel col-6"><div className="panel-head"><div className="panel-title"><h3>Resources & scaling</h3></div></div><div className="panel-body"><dl className="kv"><dt>CPU request</dt><dd>{wl.resources.requests.cpu}</dd><dt>CPU limit</dt><dd>{wl.resources.limits.cpu}</dd><dt>Memory request</dt><dd>{wl.resources.requests.memory}</dd><dt>Memory limit</dt><dd>{wl.resources.limits.memory}</dd><dt>HPA</dt><dd>{wl.hpa ? `${wl.hpaState.min}–${wl.hpaState.max} / ${wl.hpaState.targetCPU}% CPU` : 'off'}</dd><dt>Strategy</dt><dd>{wl.strategy}</dd></dl></div></section>
        </div>
      ) : null}

      {scaleOpen ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setScaleOpen(false)}><div className="modal" role="dialog" aria-modal="true" aria-label="Scale workload"><div className="modal-head"><div><span className="eyebrow">Scale</span><h2>{wl.name}</h2></div><span className="badge ghost">{wl.readyReplicas}/{wl.replicas} ready</span></div><div className="modal-body"><label className="label" htmlFor="replicas">Desired replicas</label><input id="replicas" className="input" type="number" min="0" max="50" value={replicas} onChange={(e) => setReplicas(e.target.value)} style={{ marginTop: 6 }} /><p className="tiny dim" style={{ marginTop: 6 }}>0–50. Scaling to zero is allowed, but the service will have no endpoints.</p></div><div className="modal-foot"><button className="btn" onClick={() => setScaleOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={doScale}>Apply scale</button></div></div></div>
      ) : null}

      {rollbackOpen ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setRollbackOpen(false)}><div className="modal" role="dialog" aria-modal="true" aria-label="Rollback revision"><div className="modal-head"><div><span className="eyebrow">Rollback</span><h2>Restore a revision.</h2></div><span className="badge amber">blast radius</span></div><div className="modal-body"><label className="label" htmlFor="revision">Target revision</label><select id="revision" className="select" value={targetRevision} onChange={(e) => setTargetRevision(e.target.value)} style={{ marginTop: 6 }}>{history.map((r) => <option key={r.revision} value={r.revision}>rev {r.revision} — {r.image} ({r.changeCause})</option>)}</select><p className="tiny dim" style={{ marginTop: 8 }}>This creates a new revision pointing at the old template. It does not rewrite history. If the release included a schema migration, rolling back the image may not be enough.</p></div><div className="modal-foot"><button className="btn" onClick={() => setRollbackOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={rollback}>Roll back</button></div></div></div>
      ) : null}

      {deletePod ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setDeletePod(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="Delete pod"><div className="modal-head"><div><span className="eyebrow">Delete pod</span><h2>{deletePod.name}</h2></div><span className="badge coral">destructive</span></div><div className="modal-body"><p className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>The ReplicaSet will create a replacement. That is usually the point: you are testing the restart path, not reducing capacity. If the new pod inherits the same bad config, it will fail the same way.</p></div><div className="modal-foot"><button className="btn" onClick={() => setDeletePod(null)}>Cancel</button><button className="btn btn-danger" onClick={confirmDeletePod}>Delete pod</button></div></div></div>
      ) : null}
    </div>
  );
}
