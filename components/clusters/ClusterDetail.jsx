'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { TimeSeries, Heatmap } from '@/components/charts/Charts';
import { backupPosture, seriesFor } from '@/lib/sim/selectors';
import { relTime } from '@/lib/format';

export default function ClusterDetail({ clusterId }) {
  const { state, apply, toast } = useSim();
  const cluster = state.clusters.find((c) => c.id === clusterId);
  const nodes = state.nodes.filter((n) => n.clusterId === clusterId);
  const pods = state.pods.filter((p) => p.clusterId === clusterId);
  const workloads = state.workloads.filter((w) => w.clusterId === clusterId);
  const namespaces = state.namespaces.filter((n) => n.clusterId === clusterId);
  const events = state.events.filter((e) => e.clusterId === clusterId).slice(0, 10);
  const [selectedNode, setSelectedNode] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const posture = backupPosture(state);
  const cpuSeries = seriesFor(state, { metric: 'cpu', clusterId, range: state.timeRange });
  const memSeries = seriesFor(state, { metric: 'memory', clusterId, range: state.timeRange });
  const rpsSeries = seriesFor(state, { metric: 'rps', clusterId, range: state.timeRange });

  const heatRows = nodes.map((n) => ({
    id: n.id,
    label: n.name.split('.')[0],
    cells: [
      { value: n.used.cpu, label: `${Math.round(n.used.cpu * 100)}%`, status: n.used.cpu > 0.9 ? 'critical' : n.used.cpu > 0.76 ? 'warn' : 'healthy' },
      { value: n.used.memory, label: `${Math.round(n.used.memory * 100)}%`, status: n.used.memory > 0.9 ? 'critical' : n.used.memory > 0.76 ? 'warn' : 'healthy' },
      { value: n.used.disk, label: `${Math.round(n.used.disk * 100)}%`, status: n.diskPressure || n.used.disk > 0.9 ? 'critical' : 'healthy' },
      { value: n.pods.length / 110, label: `${n.pods.length}`, status: n.pods.length > 90 ? 'warn' : 'healthy' },
    ],
  }));

  const node = selectedNode ? nodes.find((n) => n.id === selectedNode) : null;

  function action(type, nodeId) {
    apply({ type, id: nodeId });
    setConfirm(null);
    setSelectedNode(null);
    toast({ title: 'Node updated', message: `${type.replaceAll('_', ' ').toLowerCase()} applied to the node. Watch the pods reschedule.`, type: 'info' });
  }

  if (!cluster) return <div className="page"><div className="empty">Cluster not found.</div></div>;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link href="/ops/clusters" className="back-link"><Icon name="arrowRight" size={12} style={{ transform: 'rotate(180deg)' }} /> All clusters</Link>
          <div className="row" style={{ marginTop: 8 }}><span className="cluster-id"><span className={`live-dot ${cluster.status === 'Healthy' ? '' : 'paused'}`} />{cluster.id}</span><span className={`status ${cluster.status === 'Healthy' ? 'healthy' : cluster.status === 'Critical' ? 'critical' : 'degraded'}`}><span className="dot" />{cluster.status}</span></div>
          <h1>{cluster.region} / {cluster.city}</h1>
          <div className="sub">{cluster.provider} · Kubernetes {cluster.version} · {nodes.length} nodes · {pods.length} pods · created {relTime(cluster.createdAt, Date.parse(state.clock))}</div>
        </div>
        <div className="head-actions">
          <Link href={`/ops/workloads?cluster=${cluster.id}`} className="btn">Workloads <Icon name="arrowRight" size={13} /></Link>
          <Link href="/ops/recovery" className="btn">Backup {relTime(cluster.lastEtcdSnapshot, Date.parse(state.clock))}</Link>
          {cluster.id === 'prod-use1' ? <button className="btn" onClick={() => { apply({ type: 'FAILOVER_REGION', clusterId: cluster.id }); toast({ title: 'Traffic failed over', message: 'Traffic shifted to eu-west-1 and ap-southeast-1. The degraded region stays degraded until repaired.', type: 'warn' }); }}>Fail over traffic</button> : null}
        </div>
      </div>

      <div className="control-plane-strip">
        <div className="cp-cell"><span>api server</span><b>{cluster.apiLatency}ms</b><em>p99</em></div>
        <div className={`cp-cell ${cluster.etcd === 'Healthy' ? '' : 'bad'}`}><span>etcd</span><b>{cluster.etcd}</b><em>quorum</em></div>
        <div className={`cp-cell ${cluster.scheduler === 'Healthy' ? '' : 'bad'}`}><span>scheduler</span><b>{cluster.scheduler}</b><em>active</em></div>
        <div className={`cp-cell ${cluster.controller === 'Healthy' ? '' : 'bad'}`}><span>controller</span><b>{cluster.controller}</b><em>active</em></div>
        <div className="cp-cell"><span>last snapshot</span><b>{relTime(cluster.lastEtcdSnapshot, Date.parse(state.clock))}</b><em>RPO {cluster.rpoMinutes}m</em></div>
      </div>

      <div className="grid grid-12" style={{ marginTop: 16 }}>
        <section className="panel col-8">
          <div className="panel-head"><div className="panel-title"><h3>Nodes</h3><span className="unit">{nodes.length} · click for health</span></div><span className="badge ghost">{nodes.filter((n) => n.unschedulable).length} cordoned</span></div>
          <div className="panel-body flush">
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Node</th><th>Status</th><th>Role</th><th>CPU</th><th>Mem</th><th>Pods</th><th>Age</th><th className="right">Actions</th></tr></thead>
                <tbody>
                  {nodes.map((n) => (
                    <tr key={n.id} onClick={() => setSelectedNode(n.id)} style={{ cursor: 'pointer' }}>
                      <td><span className="name">{n.name.split('.')[0]}</span><span className="sub">{n.labels?.['node.kubernetes.io/instance-type']}</span></td>
                      <td><span className={`status ${n.status === 'Ready' ? 'healthy' : 'critical'}`}><span className="dot" />{n.status}</span>{n.diskPressure ? <span className="badge coral" style={{ marginLeft: 5 }}>disk</span> : null}{n.unschedulable ? <span className="badge amber" style={{ marginLeft: 5 }}>cordoned</span> : null}</td>
                      <td className="mono">{n.role}</td>
                      <td><div className="meter-row"><div className="meter"><i style={{ width: `${Math.round(n.used.cpu * 100)}%` }} /></div><span className="num">{Math.round(n.used.cpu * 100)}%</span></div></td>
                      <td><div className="meter-row"><div className="meter ice"><i style={{ width: `${Math.round(n.used.memory * 100)}%` }} /></div><span className="num">{Math.round(n.used.memory * 100)}%</span></div></td>
                      <td className="mono">{n.pods.length}</td>
                      <td className="mono">{n.ageDays}d</td>
                      <td className="right" onClick={(e) => e.stopPropagation()}>
                        {n.unschedulable ? <button className="btn btn-sm btn-ghost" onClick={() => apply({ type: 'UNCORDON_NODE', id: n.id })}>Uncordon</button> : <button className="btn btn-sm btn-ghost" onClick={() => setConfirm({ type: 'cordon', node: n })}>Cordon</button>}
                        <button className="btn btn-sm btn-ghost" onClick={() => setConfirm({ type: 'drain', node: n })}>Drain</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <div className="col-4 stack">
          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Capacity</h3><span className="unit">CPU / MEM / DISK / PODS</span></div></div>
            <div className="panel-body" style={{ overflowX: 'auto' }}><Heatmap rows={heatRows} columns={['CPU', 'MEM', 'DISK', 'PODS']} /></div>
          </section>
          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Backup posture</h3></div><Link href="/ops/recovery" className="panel-link">Recovery</Link></div>
            <div className="panel-body">
              <div className="posture-line"><span>etcd snapshot</span><b>{relTime(cluster.lastEtcdSnapshot, Date.parse(state.clock))}</b></div>
              <div className="posture-line"><span>RPO target</span><b>{cluster.rpoMinutes}m</b></div>
              <div className="posture-line"><span>RTO target</span><b>{cluster.rtoMinutes}m</b></div>
              <div className="posture-line"><span>restore drills</span><b>{state.backups.drills.filter((d) => d.status === 'Passed').length}</b></div>
              <div className="meter" style={{ marginTop: 10 }}><i style={{ width: `${Math.round(posture.coverage * 100)}%`, background: posture.coverage > 0.8 ? 'var(--lime)' : 'var(--amber)' }} /></div>
            </div>
          </section>
        </div>

        {state.certificates?.some((c) => c.clusterId === cluster.id) ? (
          <section className="panel col-4">
            <div className="panel-head"><div className="panel-title"><h3>Certificates</h3><span className="unit">{state.certificates.filter((c) => c.clusterId === cluster.id).length}</span></div></div>
            <div className="panel-body stack" style={{ gap: 8 }}>{state.certificates.filter((c) => c.clusterId === cluster.id).map((cert) => <div className="posture-line" key={cert.id}><span><span className={`status ${cert.status === 'Valid' ? 'healthy' : 'critical'}`}><span className="dot" />{cert.status}</span><br /><span className="mono tiny">{cert.name} · expires {relTime(cert.expiresAt, Date.parse(state.clock))}</span></span><button className="btn btn-sm" onClick={() => { apply({ type: 'RENEW_CERT', id: cert.id }); toast({ title: 'Certificate renewed', message: 'Valid for 90 days. The edge pods will pick it up.', type: 'success' }); }}>Renew</button></div>)}</div>
          </section>
        ) : null}

        <section className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Namespaces</h3><span className="unit">{namespaces.length}</span></div></div>
          <div className="panel-body flush">
            <table className="data-table compact">
              <thead><tr><th>Namespace</th><th>Team</th><th className="right">Pods</th><th className="right">CPU</th></tr></thead>
              <tbody>{namespaces.slice(0, 10).map((n) => <tr key={n.id}><td className="mono">{n.name}</td><td>{n.team}</td><td className="right mono">{n.used.pods}</td><td className="right mono">{n.used.cpu}m</td></tr>)}</tbody>
            </table>
          </div>
        </section>

        <section className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Pulse</h3><span className="unit">{state.timeRange}</span></div></div>
          <div className="panel-body" style={{ paddingTop: 8 }}>
            <TimeSeries series={[{ id: 'cpu', label: 'CPU', data: cpuSeries, color: 'var(--lime)' }, { id: 'mem', label: 'Memory', data: memSeries, color: 'var(--ice)' }]} height={140} format={(v) => `${Math.round(v * 100)}%`} ariaLabel="Cluster CPU and memory" />
          </div>
        </section>

        <section className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Recent events</h3></div><Link href="/ops/observability?view=logs" className="panel-link">Logs</Link></div>
          <div className="panel-body flush">
            {events.length ? events.slice(0, 6).map((e) => <div className="event-row" key={e.id} style={{ gridTemplateColumns: '20px 1fr' }}><span className={`event-icon ${e.severity}`}><Icon name={e.severity === 'warn' ? 'alert' : 'check'} size={11} /></span><div><b className="tiny">{e.reason}</b><span className="tiny dim" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.message}</span></div></div>) : <div className="table-empty">No events.</div>}
          </div>
        </section>
      </div>

      {confirm ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setConfirm(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Confirm node action">
            <div className="modal-head"><div><span className="eyebrow">{confirm.type} node</span><h2>{confirm.node.name.split('.')[0]}</h2></div><span className={`badge ${confirm.type === 'drain' ? 'coral' : 'amber'}`}>{confirm.node.pods.length} pods</span></div>
            <div className="modal-body">
              <p className="muted" style={{ fontSize: 13, lineHeight: 1.65 }}>{confirm.type === 'drain' ? 'Draining evicts every pod on the node. The simulation will reschedule them to other workers; a PDB-aware real cluster might refuse if it would drop below the disruption budget.' : 'Cordoning marks the node unschedulable. Existing pods keep running; no new pods will land here.'}</p>
            </div>
            <div className="modal-foot"><button className="btn" onClick={() => setConfirm(null)}>Cancel</button><button className="btn btn-primary" onClick={() => action(confirm.type === 'drain' ? 'DRAIN_NODE' : 'CORDON_NODE', confirm.node.id)}>Confirm {confirm.type}</button></div>
          </div>
        </div>
      ) : null}

      {node ? (
        <>
          <div className="drawer-overlay" onClick={() => setSelectedNode(null)} />
          <aside className="drawer" aria-label="Node health">
            <div className="drawer-head"><div><span className="eyebrow">Node health</span><h2 style={{ fontSize: 18 }}>{node.name.split('.')[0]}</h2></div><button className="icon-btn" onClick={() => setSelectedNode(null)} aria-label="Close"><Icon name="x" /></button></div>
            <div className="drawer-body stack">
              <div className="row"><span className={`status ${node.status === 'Ready' ? 'healthy' : 'critical'}`}><span className="dot" />{node.status}</span><span className="badge ghost">{node.role}</span><span className="badge ghost">{node.version}</span></div>
              <div className="sitrep-grid">
                <div><span className="mono-label">CPU</span><p>{Math.round(node.used.cpu * 100)}% used · {Math.round(node.requested.cpu)}m requested</p></div>
                <div><span className="mono-label">Memory</span><p>{Math.round(node.used.memory * 100)}% used · {Math.round(node.requested.memory)}Mi requested</p></div>
                <div><span className="mono-label">Disk</span><p>{Math.round(node.used.disk * 100)}% used {node.diskPressure ? '· DiskPressure=True' : ''}</p></div>
                <div><span className="mono-label">Pods</span><p>{node.pods.length} scheduled</p></div>
              </div>
              <div>
                <span className="mono-label">Conditions</span>
                <div className="stack" style={{ gap: 5, marginTop: 6 }}>{node.conditions.map((c) => <div className="posture-line" key={c.type}><span>{c.type}</span><b className={c.status === 'True' && c.type !== 'MemoryPressure' && c.type !== 'DiskPressure' ? 'status healthy' : c.status === 'True' ? 'status critical' : 'status neutral'}><span className="dot" />{c.status}</b></div>)}</div>
              </div>
              <div>
                <span className="mono-label">Top pods</span>
                <div className="stack" style={{ gap: 5, marginTop: 6 }}>{state.pods.filter((p) => p.nodeId === node.id).slice(0, 8).map((p) => <div className="posture-line" key={p.id}><span className="mono">{p.name.slice(0, 28)}</span><b className={p.ready ? 'status healthy' : 'status critical'}>{p.status}</b></div>)}</div>
              </div>
              <div className="row">
                {node.unschedulable ? <button className="btn btn-sm" onClick={() => action('UNCORDON_NODE', node.id)}>Uncordon</button> : <button className="btn btn-sm" onClick={() => action('CORDON_NODE', node.id)}>Cordon</button>}
                <button className="btn btn-sm" onClick={() => action('DRAIN_NODE', node.id)}>Drain</button>
                <button className="btn btn-sm btn-danger" onClick={() => action('REPLACE_NODE', node.id)}>Replace node</button>
              </div>
            </div>
          </aside>
        </>
      ) : null}
    </div>
  );
}
