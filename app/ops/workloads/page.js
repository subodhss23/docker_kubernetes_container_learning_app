'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { relTime } from '@/lib/format';

export default function WorkloadsPage() {
  const { state, apply } = useSim();
  const [cluster, setCluster] = useState(state.activeClusterId);
  const [namespace, setNamespace] = useState('all');
  const [kind, setKind] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [view, setView] = useState('all');

  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get('cluster');
    if (c && state.clusters.some((x) => x.id === c)) setCluster(c);
  }, [state.clusters]);

  const namespaces = [...new Set(state.workloads.filter((w) => w.clusterId === cluster).map((w) => w.namespace))].sort();
  const rows = useMemo(() => state.workloads.filter((w) => {
    if (cluster !== 'all' && w.clusterId !== cluster) return false;
    if (namespace !== 'all' && w.namespace !== namespace) return false;
    if (kind !== 'all' && w.kind !== kind) return false;
    if (status === 'unhealthy' && w.status === 'Available') return false;
    if (status === 'healthy' && w.status !== 'Available') return false;
    if (query && !`${w.name} ${w.namespace} ${w.image} ${w.team}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }), [state.workloads, cluster, namespace, kind, status, query]);

  const unhealthy = state.workloads.filter((w) => w.status !== 'Available');
  const totalPods = state.pods.filter((p) => cluster === 'all' || p.clusterId === cluster).length;
  const readyPods = state.pods.filter((p) => (cluster === 'all' || p.clusterId === cluster) && p.ready).length;
  const restarts = state.pods.filter((p) => cluster === 'all' || p.clusterId === cluster).reduce((a, p) => a + p.restarts, 0);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Orchestration / workloads</span>
          <h1>Workloads</h1>
          <div className="sub">Deployments, pods, services, health, revisions, and logs. The ownership chain is real: Deployment → ReplicaSet → Pod. Click a row for the operator view.</div>
        </div>
        <div className="head-actions">
          <div className="stat-inline"><b>{readyPods}/{totalPods}</b><span>pods ready</span></div>
          <div className="stat-inline"><b>{unhealthy.length}</b><span>unhealthy</span></div>
          <div className="stat-inline"><b>{restarts}</b><span>restarts</span></div>
          <Link href="/ops/deploy" className="btn btn-primary">Deploy <Icon name="arrowRight" size={14} /></Link>
        </div>
      </div>

      <div className="workload-toolbar panel">
        <div className="search-input" style={{ flex: 1, minWidth: 220 }}>
          <Icon name="search" />
          <input className="input" placeholder="Search workloads, images, teams…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search workloads" />
        </div>
        <select className="select" value={cluster} onChange={(e) => setCluster(e.target.value)} aria-label="Cluster">
          <option value="all">All clusters</option>
          {state.clusters.map((c) => <option key={c.id} value={c.id}>{c.id}</option>)}
        </select>
        <select className="select" value={namespace} onChange={(e) => setNamespace(e.target.value)} aria-label="Namespace">
          <option value="all">All namespaces</option>
          {namespaces.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <select className="select" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind">
          <option value="all">All kinds</option>
          <option value="Deployment">Deployment</option>
          <option value="DaemonSet">DaemonSet</option>
        </select>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="all">All statuses</option>
          <option value="healthy">Healthy</option>
          <option value="unhealthy">Unhealthy</option>
        </select>
      </div>

      <div className="panel">
        <div className="panel-head"><div className="panel-title"><h3>Inventory</h3><span className="unit">{rows.length} workloads</span></div><span className="status neutral"><span className="dot" /> cluster {cluster}</span></div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Kind</th><th>Namespace</th><th>Cluster</th><th>Ready</th><th>Status</th><th>Image</th><th>Restarts</th><th>Age</th><th /></tr></thead>
            <tbody>
              {rows.map((w) => {
                const pods = state.pods.filter((p) => p.workloadId === w.id);
                const restarts = pods.reduce((a, p) => a + p.restarts, 0);
                return (
                  <tr key={w.id}>
                    <td><Link href={`/ops/workloads/${w.clusterId}/${w.namespace}/${w.name}`} className="name">{w.name}</Link><span className="sub">{w.team}</span></td>
                    <td className="mono">{w.kind}</td>
                    <td className="mono">{w.namespace}</td>
                    <td className="mono">{w.clusterId}</td>
                    <td className="mono">{w.readyReplicas}/{w.replicas}</td>
                    <td><span className={`status ${w.status === 'Available' ? 'healthy' : w.status === 'Progressing' ? 'degraded' : 'critical'}`}><span className="dot" />{w.status}</span></td>
                    <td className="mono tiny">{w.image}:{w.imageTag}</td>
                    <td className="mono">{restarts}</td>
                    <td className="mono">{relTime(w.createdAt, Date.parse(state.clock))}</td>
                    <td><Link href={`/ops/workloads/${w.clusterId}/${w.namespace}/${w.name}`} className="btn btn-sm btn-ghost" aria-label={`Open ${w.name}`}><Icon name="arrowRight" size={13} /></Link></td>
                  </tr>
                );
              })}
              {!rows.length ? <tr><td colSpan="10"><div className="table-empty">No workloads match those filters. Loosen one.</div></td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>

      {unhealthy.length ? (
        <div className="panel" style={{ marginTop: 16 }}>
          <div className="panel-head"><div className="panel-title"><h3>Needs attention</h3><span className="unit">{unhealthy.length}</span></div><Link href="/ops/incidents" className="panel-link">Incidents</Link></div>
          <div className="attention-grid">
            {unhealthy.slice(0, 6).map((w) => (
              <Link href={`/ops/workloads/${w.clusterId}/${w.namespace}/${w.name}`} className="attention-card" key={w.id}>
                <span className={`status ${w.status === 'Progressing' ? 'degraded' : 'critical'}`}><span className="dot" />{w.status}</span>
                <b>{w.name}</b>
                <span>{w.clusterId} / {w.namespace}</span>
                <em>{w.readyReplicas}/{w.replicas} ready · {state.pods.filter((p) => p.workloadId === w.id).reduce((a, p) => a + p.restarts, 0)} restarts</em>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
