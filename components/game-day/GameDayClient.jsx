'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { serviceCatalog } from '@/lib/sim/selectors';
import { relTime } from '@/lib/format';

const EXPERIMENTS = [
  { id: 'pod-kill', title: 'Kill a pod', body: 'Mark a pod as ChaosKilled and pull it out of the ready set. The workload degrades; you recover it like a real crashloop.', icon: 'container', blast: 'One pod; one Deployment short.' },
  { id: 'bad-image', title: 'Ship a bad image', body: 'Point a workload at v0.0.0-chaos. Every new pod hits ImagePullBackOff. Recovery is a set-image + rollout verification.', icon: 'registry', blast: 'All replicas of one workload lose the ability to start new pods.' },
  { id: 'node-drain', title: 'Drain a node', body: 'Cordon and drain a worker. Pods reschedule to other workers; the capacity picture changes immediately.', icon: 'cluster', blast: 'One node’s pods are evicted and rescheduled.' },
];

export default function GameDayClient() {
  const sim = useSim();
  const { state, apply, toast } = sim;
  const [experiment, setExperiment] = useState('pod-kill');
  const [clusterId, setClusterId] = useState(state.activeClusterId);
  const [service, setService] = useState('checkout-api');
  const [nodeId, setNodeId] = useState('');
  const [confirm, setConfirm] = useState(false);
  const services = useMemo(() => serviceCatalog(state), [state]);
  const nodes = state.nodes.filter((n) => n.clusterId === clusterId && n.role === 'worker');
  const wl = state.workloads.find((w) => w.name === service && w.clusterId === clusterId);
  const node = state.nodes.find((n) => n.id === (nodeId || nodes[0]?.id));
  const exp = EXPERIMENTS.find((e) => e.id === experiment);
  const history = state.gameDays || [];

  function run() {
    if (experiment === 'node-drain' && !node) return toast({ title: 'Pick a node', message: 'No worker selected in this cluster.', type: 'error' });
    if (experiment !== 'node-drain' && !wl) return toast({ title: 'Pick a workload', message: 'That service does not exist in the selected cluster.', type: 'error' });
    apply({ type: 'RUN_GAME_DAY', experiment, clusterId, workloadId: wl?.id, nodeId: node?.id, service });
    setConfirm(false);
    toast({ title: 'Game Day started', message: `${exp.title} on ${experiment === 'node-drain' ? node.name.split('.')[0] : service}. The incident queue is ready.`, type: 'warn', duration: 6000 });
    sim.track('game_day_started', { experiment, cluster_id: clusterId, service: experiment === 'node-drain' ? null : service });
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Operations / controlled failure</span>
          <h1>Game Day</h1>
          <div className="sub">The best way to learn the first five minutes of an incident is to cause one on purpose. Pick an experiment, read the blast radius, and run it. The pager is already fake; the consequences are not.</div>
        </div>
        <div className="head-actions"><Link href="/ops/incidents" className="btn">Incident queue <Icon name="arrowRight" size={13} /></Link><Link href="/ops/terminal" className="btn">Terminal</Link></div>
      </div>

      <div className="game-day-layout">
        <div className="stack">
          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Choose an experiment</h3><span className="unit">simulated</span></div><span className="badge amber">be deliberate</span></div>
            <div className="panel-body"><div className="experiment-grid">{EXPERIMENTS.map((e) => <button className={`experiment-card ${experiment === e.id ? 'active' : ''}`} key={e.id} onClick={() => setExperiment(e.id)}><Icon name={e.icon} size={20} /><b>{e.title}</b><span>{e.body}</span><em>{e.blast}</em></button>)}</div></div>
          </section>

          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Target & blast radius</h3></div></div>
            <div className="panel-body">
              <div className="deploy-form">
                <div className="field"><label htmlFor="gd-cluster">Cluster</label><select id="gd-cluster" className="select" value={clusterId} onChange={(e) => { setClusterId(e.target.value); setNodeId(''); }}>{state.clusters.map((c) => <option key={c.id} value={c.id}>{c.id}</option>)}</select></div>
                {experiment === 'node-drain' ? <div className="field"><label htmlFor="gd-node">Node</label><select id="gd-node" className="select" value={node?.id || ''} onChange={(e) => setNodeId(e.target.value)}>{nodes.map((n) => <option key={n.id} value={n.id}>{n.name.split('.')[0]} · {n.pods.length} pods</option>)}</select></div> : <div className="field"><label htmlFor="gd-service">Workload</label><select id="gd-service" className="select" value={service} onChange={(e) => setService(e.target.value)}>{services.map((s) => <option key={s.name} value={s.name}>{s.name} · {s.namespace}</option>)}</select></div>}
              </div>
              <div className="callout warn" style={{ marginTop: 14 }}><b>Blast radius:</b> {exp.blast} {experiment === 'node-drain' ? `This will move ${node?.pods.length || 0} pods off ${node?.name.split('.')[0] || 'the node'}.` : wl ? `${wl.clusterId}/${wl.namespace}/${wl.name} has ${wl.replicas} replicas; ${experiment === 'bad-image' ? 'all new pods will fail to pull' : 'one pod will be marked down'}.` : 'Pick a workload.'}</div>
              <div className="row" style={{ marginTop: 12 }}><button className="btn btn-danger" onClick={() => setConfirm(true)} disabled={experiment === 'node-drain' ? !node : !wl}><Icon name="play" size={13} /> Run Game Day</button><Link href="/ops/observability" className="btn btn-ghost">Open telemetry</Link></div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>History</h3><span className="unit">{history.length}</span></div></div>
            <div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>Experiment</th><th>Cluster</th><th>Target</th><th>Started</th><th>Status</th></tr></thead><tbody>{history.length ? history.map((g) => <tr key={g.id}><td className="mono">{g.id}</td><td className="mono">{g.experiment}</td><td className="mono">{g.clusterId}</td><td className="tiny">{g.target}</td><td className="mono">{relTime(g.startedAt, Date.parse(state.clock))}</td><td><span className="badge amber">{g.status}</span></td></tr>) : <tr><td colSpan="6"><div className="table-empty">No experiments yet. You are still in the calm part of the shift.</div></td></tr>}</tbody></table></div>
          </section>
        </div>

        <aside className="stack">
          <div className="callout"><b>Game Day rules.</b> Announce it, pick one blast radius, run one experiment, watch the signals, recover, and write the debrief. Do not stack three experiments and call it chaos engineering; that is just a bad deploy.</div>
          <div className="panel"><div className="panel-head"><div className="panel-title"><h3>What to watch</h3></div></div><div className="panel-body"><ul className="dot-list"><li>Command Center: active incidents, pods, restarts, error budget.</li><li>Workloads: ready/desired, health, events, logs.</li><li>Observability: p99, 5xx, log error fingerprints.</li><li>Incidents: new alert, sitrep, checks.</li><li>Afterward: postmortem and one owned action.</li></ul></div></div>
          <div className="panel"><div className="panel-head"><div className="panel-title"><h3>Recovery hints</h3></div></div><div className="panel-body"><p className="small muted">Pod kill: `kubectl rollout restart` or set the image back. Bad image: `kubectl set image` to a known-good tag. Node drain: uncordon or replace the node; watch the PDB. The checks are state, not buttons.</p></div></div>
        </aside>
      </div>

      {confirm ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setConfirm(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Confirm Game Day"><div className="modal-head"><div><span className="eyebrow">Game Day / confirm</span><h2>Cause a failure on purpose?</h2></div><span className="badge coral">blast radius</span></div><div className="modal-body"><p className="muted" style={{ fontSize: 13, lineHeight: 1.65 }}>{exp.title} on <b>{experiment === 'node-drain' ? node?.name : `${clusterId}/${service}`}</b>. {exp.blast} This is a simulation; no real host is touched. The incident queue will show the consequences.</p></div><div className="modal-foot"><button className="btn" onClick={() => setConfirm(false)}>Not yet</button><button className="btn btn-danger" onClick={run}>Run experiment</button></div></div>
        </div>
      ) : null}
    </div>
  );
}
