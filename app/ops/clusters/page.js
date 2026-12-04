'use client';

import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { Topology } from '@/components/charts/Charts';
import { backupPosture, clusterHealth, topology } from '@/lib/sim/selectors';
import { relTime } from '@/lib/format';

export default function ClustersPage() {
  const { state, apply } = useSim();
  const clusters = clusterHealth(state);
  const posture = backupPosture(state);
  const nodes = state.nodes;
  const workers = nodes.filter((n) => n.role === 'worker');
  const unhealthy = nodes.filter((n) => n.status !== 'Ready' || n.diskPressure);
  const graph = topology(state);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Infrastructure / 5 clusters / 26 nodes</span>
          <h1>Clusters</h1>
          <div className="sub">The 30% that keeps the 70% alive. Control plane health, node pressure, capacity, and the backup posture you would want at 3 AM.</div>
        </div>
        <div className="head-actions">
          <select className="select" value={state.activeClusterId} onChange={(e) => apply({ type: 'SET_CLUSTER', clusterId: e.target.value })} aria-label="Active cluster">
            {state.clusters.map((c) => <option key={c.id} value={c.id}>{c.id}</option>)}
          </select>
          <Link href="/ops/game-day" className="btn">Game Day <Icon name="play" size={13} /></Link>
          <Link href="/ops/recovery" className="btn">Recovery posture <Icon name="arrowRight" size={14} /></Link>
        </div>
      </div>

      <div className="cluster-summary-row">
        <div className="panel mini-summary"><span>Clusters</span><b>{clusters.length}</b><em>{clusters.filter((c) => c.status === 'Healthy').length} healthy</em></div>
        <div className="panel mini-summary"><span>Nodes ready</span><b>{nodes.filter((n) => n.status === 'Ready').length}/{nodes.length}</b><em>{unhealthy.length} need attention</em></div>
        <div className="panel mini-summary"><span>Workers</span><b>{workers.length}</b><em>{nodes.filter((n) => n.role === 'control-plane').length} control plane</em></div>
        <div className="panel mini-summary"><span>Backup coverage</span><b>{Math.round(posture.coverage * 100)}%</b><em>RPO actual {posture.rpoActual}m</em></div>
      </div>

      <div className="cluster-detail-grid">
        {clusters.map((c) => (
          <Link href={`/ops/clusters/${c.id}`} className="cluster-detail-card panel" key={c.id}>
            <div className="spread">
              <div>
                <div className="cluster-id"><span className="live-dot" style={{ background: c.status === 'Healthy' ? 'var(--lime)' : c.status === 'Critical' ? 'var(--coral)' : 'var(--amber)' }} />{c.id}</div>
                <div className="cluster-region mono">{c.region} · {c.city} · {c.version}</div>
              </div>
              <span className={`status ${c.status === 'Healthy' ? 'healthy' : c.status === 'Critical' ? 'critical' : 'degraded'}`}><span className="dot" />{c.status}</span>
            </div>
            <div className="cluster-card-stats">
              <div><span>nodes</span><b>{c.nodesReady}/{c.nodeTotal}</b></div>
              <div><span>pods</span><b>{c.readyPods}/{c.pods}</b></div>
              <div><span>p99</span><b>{Math.round(c.p99)}ms</b></div>
              <div><span>api</span><b>{c.apiLatency}ms</b></div>
            </div>
            <div className="meter-row"><span className="mono tiny dim">CPU</span><div className="meter"><i style={{ width: `${Math.round(c.cpu * 100)}%` }} /></div><span className="num">{Math.round(c.cpu * 100)}%</span></div>
            <div className="meter-row"><span className="mono tiny dim">MEM</span><div className="meter ice"><i style={{ width: `${Math.round(c.memory * 100)}%` }} /></div><span className="num">{Math.round(c.memory * 100)}%</span></div>
            <div className="cluster-card-foot">
              <span className={`status ${c.etcd === 'Healthy' ? 'healthy' : 'critical'}`}><span className="dot" /> etcd {c.etcd}</span>
              <span className="tiny dim">snapshot {relTime(c.lastEtcdSnapshot, Date.parse(state.clock))}</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-12" style={{ marginTop: 16 }}>
        <section className="panel col-8">
          <div className="panel-head"><div className="panel-title"><h3>Topology</h3><span className="unit">region → cluster → workload</span></div><span className="badge ghost">{nodes.length} nodes</span></div>
          <div className="panel-body" style={{ overflowX: 'auto' }}>
            <Topology graph={graph} onNodeClick={(n) => n.type === 'cluster' && (window.location.href = `/ops/clusters/${n.id.replace('cluster:', '')}`)} />
          </div>
        </section>
        <section className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Needs attention</h3><span className="unit">{unhealthy.length}</span></div></div>
          <div className="panel-body stack" style={{ gap: 8 }}>
            {unhealthy.length ? unhealthy.slice(0, 8).map((n) => (
              <Link href={`/ops/clusters/${n.clusterId}`} className="attention-row" key={n.id}>
                <span className={`status ${n.status === 'Ready' ? 'degraded' : 'critical'}`}><span className="dot" />{n.status}</span>
                <span className="mono">{n.name.split('.')[0]}</span>
                <span className="tiny dim">{n.diskPressure ? 'disk pressure' : 'kubelet not ready'}</span>
              </Link>
            )) : <div className="empty" style={{ padding: 22 }}><Icon name="check" className="empty-icon" /><h3>All nodes Ready</h3><p>For now. Capacity is a loan, not a gift.</p></div>}
          </div>
        </section>
      </div>
    </div>
  );
}
