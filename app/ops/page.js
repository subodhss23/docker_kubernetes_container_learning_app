'use client';

import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { TimeSeries, Sparkline, Donut, Gauge, Heatmap } from '@/components/charts/Charts';
import {
  activeIncidents,
  backupPosture,
  clusterHealth,
  kpis,
  nodeCapacity,
  podStateCounts,
  recentEvents,
  rolloutProgress,
  seriesFor,
  topRestarts,
} from '@/lib/sim/selectors';
import { fmtNum, relTime, sevLabel } from '@/lib/format';

function Kpi({ label, value, suffix, foot, tone, spark, onOpen }) {
  const Tag = onOpen ? Link : 'div';
  return (
    <Tag href={onOpen} className="panel kpi" style={{ textDecoration: 'none' }}>
      <div className="kpi-label"><span>{label}</span>{tone ? <span className={`delta ${tone}`}>{tone === 'down' ? '▼' : tone === 'warn' ? '!' : '▲'}</span> : null}</div>
      <div className="kpi-value">{value}{suffix ? <small>{suffix}</small> : null}</div>
      <div className="kpi-foot"><span>{foot}</span>{spark ? <Sparkline data={spark} width={66} height={18} color={tone === 'down' ? 'var(--coral)' : tone === 'warn' ? 'var(--amber)' : 'var(--lime)'} /> : null}</div>
    </Tag>
  );
}

export default function CommandCenterPage() {
  const { state, apply, plan, progress, prefs, history } = useSim();
  const active = activeIncidents(state);
  const health = kpis(state);
  const clusters = clusterHealth(state);
  const posture = backupPosture(state);
  const events = recentEvents(state, { limit: 10, clusterId: state.activeClusterId });
  const podStates = podStateCounts(state);
  const restarts = topRestarts(state, { limit: 6 });
  const rollouts = rolloutProgress(state);
  const nodes = nodeCapacity(state).slice(0, 10);
  const spark = (metric) => seriesFor(state, { metric, range: '1h', points: 18 });
  const annotations = active
    .map((i) => ({ t: Date.parse(i.startedAt), type: 'incident', label: i.title }))
    .filter((a) => !Number.isNaN(a.t));
  const traffic = seriesFor(state, { metric: 'rps' });
  const errors = seriesFor(state, { metric: 'errors', range: state.timeRange });
  const latency = seriesFor(state, { metric: 'p99', range: state.timeRange });
  const clusterNames = clusters.map((c) => c.id);
  const shiftTasks = [
    { label: 'Set your shift level', done: Boolean(prefs.experience), href: '/ops/settings' },
    { label: 'Run a terminal command', done: (progress.commands || 0) > 0 || history.length > 0, href: '/ops/terminal' },
    { label: 'Resolve one incident', done: Object.keys(progress.incidents || {}).length > 0, href: '/ops/incidents' },
    { label: 'Pass one lab', done: Object.keys(progress.lessons || {}).length > 0, href: '/ops/academy' },
  ];
  const shiftDone = shiftTasks.filter((t) => t.done).length;
  const heatRows = nodes.map((n) => ({

    id: n.id,
    label: n.label,
    cells: [
      { value: n.cpu, label: `${Math.round(n.cpu * 100)}%`, status: n.cpu > 0.9 ? 'critical' : n.cpu > 0.76 ? 'warn' : 'healthy', title: `${n.clusterId} CPU ${Math.round(n.cpu * 100)}%` },
      { value: n.memory, label: `${Math.round(n.memory * 100)}%`, status: n.memory > 0.9 ? 'critical' : n.memory > 0.76 ? 'warn' : 'healthy', title: `${n.clusterId} memory ${Math.round(n.memory * 100)}%` },
      { value: n.disk, label: `${Math.round(n.disk * 100)}%`, status: n.disk > 0.9 ? 'critical' : n.disk > 0.76 ? 'warn' : 'healthy', title: `${n.clusterId} disk ${Math.round(n.disk * 100)}%` },
      { value: n.pods / 110, label: `${n.pods}`, status: n.pods > 90 ? 'warn' : 'healthy', title: `${n.pods} pods` },
    ],
  }));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Shift 02:14–10:14 UTC / Platform on-call</span>
          <h1>Command Center</h1>
          <div className="sub">{active.length ? `${active.length} active incident${active.length === 1 ? '' : 's'}; highest ${sevLabel(active[0].severity)}. The platform is not on fire. It is smoking, and the error budget is watching.` : 'The platform is quiet. Statistically, this is when someone pushes to main without reading the diff.'}</div>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => apply({ type: 'TOGGLE_PAUSE' })}><Icon name={state.paused ? 'play' : 'pause'} size={14} /> {state.paused ? 'Resume live' : 'Pause live'}</button>
          <select className="select" style={{ width: 100 }} aria-label="Dashboard time range" value={state.timeRange} onChange={(e) => apply({ type: 'SET_RANGE', range: e.target.value })}>
            {['15m', '1h', '6h', '24h', '7d'].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <Link href="/ops/incidents" className="btn btn-primary">Open incident queue <Icon name="arrowRight" size={14} /></Link>
        </div>
      </div>

      {active.length ? (
        <div className="incident-banner">
          <div className="incident-banner-sev"><span className={`sev sev-${active[0].severity}`}><span className="dot" /> {sevLabel(active[0].severity)}</span></div>
          <div className="incident-banner-copy">
            <b>{active[0].title}</b>
            <span>{active[0].summary || active[0].service} · {active[0].clusterId} / {active[0].namespace} · started {relTime(active[0].startedAt, Date.parse(state.clock))}</span>
          </div>
          <Link href={`/ops/incidents/${active[0].id}`} className="btn btn-sm btn-primary">Take it <Icon name="arrowRight" size={13} /></Link>
        </div>
      ) : null}

      <div className="kpi-row">
        <Kpi label="Availability" value={(health.availability * 100).toFixed(3)} suffix="%" foot="30d SLO · all services" tone={health.availability < 0.995 ? 'warn' : 'up'} spark={spark('availability')} />
        <Kpi label="Error budget" value={Math.round(health.errorBudget * 100)} suffix="%" foot={`${state.slos.reduce((a, s) => a + s.budgetMinutes, 0)}m left across SLOs`} tone={health.errorBudget < 0.4 ? 'warn' : 'up'} spark={spark('errorBudget')} />
        <Kpi label="Ready pods" value={health.readyPods} suffix={`/${health.desiredPods}`} foot={`${health.desiredPods - health.readyPods} not ready`} tone={health.readyPods < health.desiredPods ? 'warn' : 'up'} spark={spark('restarts')} />
        <Kpi label="p99 latency" value={health.p99} suffix="ms" foot="service-weighted" tone={health.p99 > 250 ? 'warn' : 'up'} spark={spark('p99')} />
        <Kpi label="Nodes ready" value={health.nodesReady} suffix={`/${health.nodeTotal}`} foot="across 5 clusters" tone={health.nodesReady < health.nodeTotal ? 'warn' : 'up'} spark={spark('cpu')} />
        <Kpi label="Backup coverage" value={Math.round(posture.coverage * 100)} suffix="%" foot={`last snapshot ${relTime(posture.lastSnapshot, Date.parse(state.clock))}`} tone={posture.coverage < 0.9 ? 'warn' : 'up'} spark={spark('backupSize')} />
        <Kpi label="Restart rate" value={health.restartRate.toFixed(2)} suffix="/pod" foot={`${health.restartTotal} restarts total`} tone={health.restartTotal > 10 ? 'warn' : 'up'} spark={spark('restarts')} />
        <Kpi label="Rollouts" value={health.rollouts} suffix="live" foot="progressing or paused" tone={health.rollouts ? 'warn' : 'up'} onOpen="/ops/deploy" spark={spark('rps')} />
      </div>

      <div className="grid grid-12" style={{ marginTop: 16 }}>
        <section className="panel col-8">
          <div className="panel-head">
            <div className="panel-title"><h3>Traffic & errors</h3><span className="unit">{state.timeRange} · req/s + 5xx rate</span></div>
            <div className="panel-tools"><span className="status info"><span className="dot" /> {state.paused ? 'paused' : 'live'}</span><Link href="/ops/observability" className="panel-link">Observability</Link></div>
          </div>
          <div className="panel-body" style={{ paddingTop: 8 }}>
            <TimeSeries
              series={[
                { id: 'rps', label: 'requests', data: traffic, color: 'var(--lime)' },
                { id: 'errors', label: '5xx %', data: errors.map((d) => ({ ...d, v: d.v * 10 })), color: 'var(--coral)' },
              ]}
              height={210}
              unit=""
              format={(v) => (v >= 100 ? Math.round(v) : v.toFixed(1))}
              annotations={annotations}
              ariaLabel="Traffic and 5xx rate over time"
            />
          </div>
        </section>

        <div className="col-4 stack">
          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Error budget</h3><span className="unit">30d</span></div><Link href="/ops/observability?view=slo" className="panel-link">SLOs</Link></div>
            <div className="panel-body error-budget-body">
              <Gauge value={Math.max(0, Math.min(1, health.errorBudget))} label="remaining" size={150} color={health.errorBudget < 0.4 ? 'var(--amber)' : 'var(--lime)'} />
              <div className="budget-copy">
                <b>{state.slos.reduce((a, s) => a + s.budgetMinutes, 0)}m</b>
                <span>left across {state.slos.length} SLOs</span>
                <div className={`status ${active.some((i) => i.severity === 1) ? 'critical' : active.length ? 'degraded' : 'healthy'}`}><span className="dot" /> {active.length ? 'burning faster than budget' : 'inside budget'}</div>
              </div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Backup posture</h3></div><Link href="/ops/recovery" className="panel-link">Recovery</Link></div>
            <div className="panel-body">
              <div className="posture-line"><span>Last etcd snapshot</span><b>{relTime(posture.lastSnapshot, Date.parse(state.clock))}</b></div>
              <div className="posture-line"><span>Healthy policies</span><b>{posture.healthy}/{posture.total}</b></div>
              <div className="posture-line"><span>Last restore drill</span><b>{posture.lastDrill ? relTime(posture.lastDrill.ranAt, Date.parse(state.clock)) : 'never run'}</b></div>
              <div className="meter" style={{ marginTop: 10 }}><i style={{ width: `${Math.round(posture.coverage * 100)}%`, background: posture.coverage > 0.8 ? 'var(--lime)' : 'var(--amber)' }} /></div>
              <div className="kpi-foot" style={{ marginTop: 7 }}><span>RPO target {posture.rpoTarget}m · actual {posture.rpoActual}m</span><span className={`badge ${posture.coverage > 0.8 ? 'lime' : 'amber'}`}>{posture.coverage > 0.8 ? 'recoverable' : 'attention'}</span></div>
            </div>
          </section>
        </div>

        <section className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Active incidents</h3><span className="unit">{active.length}</span></div><Link href="/ops/incidents" className="panel-link">Queue</Link></div>
          <div className="panel-body stack" style={{ gap: 8 }}>
            {active.length ? active.slice(0, 3).map((inc) => (
              <Link href={`/ops/incidents/${inc.id}`} className="incident-mini" key={inc.id}>
                <div className="spread"><span className={`sev sev-${inc.severity}`}><span className="dot" /> {sevLabel(inc.severity)}</span><span className="tiny dim">{relTime(inc.startedAt, Date.parse(state.clock))}</span></div>
                <b>{inc.title}</b>
                <span>{inc.clusterId} / {inc.namespace} · {inc.service}</span>
              </Link>
            )) : <div className="empty" style={{ padding: 22 }}><Icon name="check" className="empty-icon" /><h3>No active incidents</h3><p>That won’t last. The queue is still open.</p></div>}
          </div>
        </section>

        <section className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Pod state</h3><span className="unit">{state.pods.length} pods</span></div><Link href="/ops/workloads" className="panel-link">Workloads</Link></div>
          <div className="panel-body donut-body">
            <Donut data={podStates} size={132} center={<><b>{health.readyPods}</b><span>ready now</span></>} />
            <div className="donut-legend">
              {podStates.map((d) => <div key={d.id}><span><i style={{ background: d.color }} />{d.id}</span><b>{d.value}</b></div>)}
            </div>
          </div>
        </section>

        <section className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Container health</h3><span className="unit">top restarts</span></div><Link href="/ops/workloads" className="panel-link">Health</Link></div>
          <div className="panel-body flush">
            {restarts.length ? (
              <table className="data-table compact">
                <thead><tr><th>Pod</th><th>Status</th><th className="right">Restarts</th></tr></thead>
                <tbody>{restarts.map((p) => <tr key={p.id}><td><span className="name">{p.workloadName}</span><span className="sub">{p.clusterId}</span></td><td><span className={`status ${p.ready ? 'healthy' : 'critical'}`}><span className="dot" />{p.status}</span></td><td className="right mono">{p.restarts}</td></tr>)}</tbody>
              </table>
            ) : <div className="table-empty">No restarts. Suspiciously calm.</div>}
          </div>
        </section>

        <section className="panel col-8">
          <div className="panel-head"><div className="panel-title"><h3>Event stream</h3><span className="unit">{state.activeClusterId} · live</span></div><Link href="/ops/observability?view=logs" className="panel-link">Logs</Link></div>
          <div className="panel-body flush">
            <div className="event-list">
              {events.length ? events.map((e) => (
                <div className="event-row" key={e.id}>
                  <span className={`event-icon ${e.severity}`}><Icon name={e.severity === 'critical' ? 'alert' : e.severity === 'warn' ? 'alert' : 'check'} size={12} /></span>
                  <span className="event-time mono">{new Date(e.ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })}</span>
                  <span className="event-reason">{e.reason}</span>
                  <span className="event-msg">{e.message}</span>
                </div>
              )) : <div className="table-empty">No events in this window.</div>}
            </div>
          </div>
        </section>

        <section className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Latency</h3><span className="unit">p99 · {state.timeRange}</span></div><Link href="/ops/observability" className="panel-link">Metrics</Link></div>
          <div className="panel-body" style={{ paddingTop: 8 }}>
            <TimeSeries series={[{ id: 'p99', label: 'p99 latency', data: latency, color: 'var(--ice)' }]} height={150} unit="ms" format={(v) => Math.round(v)} threshold={250} ariaLabel="p99 latency" />
          </div>
        </section>
      </div>

      <section className="panel shift-checklist">
        <div className="panel-head"><div className="panel-title"><h3>First shift</h3><span className="unit">{shiftDone}/{shiftTasks.length} done</span></div><span className={`badge ${shiftDone === shiftTasks.length ? 'lime' : 'ghost'}`}>{shiftDone === shiftTasks.length ? 'clocked in' : 'keep going'}</span></div>
        <div className="panel-body"><div className="shift-grid">{shiftTasks.map((t) => <Link href={t.href} key={t.label} className={`shift-task ${t.done ? 'done' : ''}`}><span className={`check-mark ${t.done ? 'pass' : 'fail'}`}>{t.done ? <Icon name="check" size={12} /> : null}</span><b>{t.label}</b><span>{t.done ? 'done' : 'open'}</span></Link>)}</div></div>
      </section>

      <div className="section-divider"><span>Global pulse</span><span className="line" /></div>

      <div className="cluster-pulse">
        {clusters.map((c) => (
          <Link href={`/ops/clusters/${c.id}`} className="cluster-card panel" key={c.id}>
            <div className="spread">
              <div className="cluster-id"><span className={`live-dot ${c.status === 'Healthy' ? '' : c.status === 'Critical' ? 'off' : 'paused'}`} />{c.id}</div>
              <span className={`status ${c.status === 'Healthy' ? 'healthy' : c.status === 'Critical' ? 'critical' : 'degraded'}`}><span className="dot" />{c.status}</span>
            </div>
            <div className="cluster-region mono">{c.region} · {c.version}</div>
            <div className="cluster-stats">
              <span><b>{c.nodesReady}/{c.nodeTotal}</b> nodes</span>
              <span><b>{c.readyPods}/{c.pods}</b> pods</span>
              <span><b>{Math.round(c.p99)}ms</b> p99</span>
            </div>
            <div className="meter-row"><span className="mono tiny dim">CPU</span><div className="meter"><i style={{ width: `${Math.round(c.cpu * 100)}%` }} /></div><span className="num">{Math.round(c.cpu * 100)}%</span></div>
            <div className="meter-row"><span className="mono tiny dim">MEM</span><div className="meter ice"><i style={{ width: `${Math.round(c.memory * 100)}%` }} /></div><span className="num">{Math.round(c.memory * 100)}%</span></div>
          </Link>
        ))}
      </div>

      <div className="grid grid-12" style={{ marginTop: 16 }}>
        <section className="panel col-7">
          <div className="panel-head"><div className="panel-title"><h3>Node capacity</h3><span className="unit">CPU / MEM / DISK / PODS</span></div><Link href="/ops/clusters" className="panel-link">All nodes</Link></div>
          <div className="panel-body" style={{ overflowX: 'auto' }}>
            <Heatmap rows={heatRows} columns={['CPU', 'MEM', 'DISK', 'PODS']} ariaLabel="Node capacity heatmap" />
          </div>
        </section>
        <section className="panel col-5">
          <div className="panel-head"><div className="panel-title"><h3>Rollout pipeline</h3><span className="unit">{rollouts.length} in flight</span></div><Link href="/ops/deploy" className="panel-link">Deploy</Link></div>
          <div className="panel-body stack" style={{ gap: 9 }}>
            {rollouts.length ? rollouts.map((r) => {
              const pct = r.steps?.length ? Math.round(((r.currentStep || 1) / r.steps.length) * 100) : 0;
              return (
                <Link href="/ops/deploy" className="rollout-mini" key={r.id}>
                  <div className="spread"><b>{r.service}</b><span className={`badge ${r.status === 'Failed' ? 'coral' : r.status === 'Paused' ? 'amber' : 'ice'}`}>{r.status}</span></div>
                  <div className="row" style={{ gap: 6, margin: '5px 0' }}><span className="mono tiny dim">{r.strategy}</span><span className="mono tiny dim">{r.regions?.join(' · ')}</span></div>
                  <div className="meter"><i style={{ width: `${pct}%`, background: r.status === 'Failed' ? 'var(--coral)' : r.status === 'Paused' ? 'var(--amber)' : 'var(--lime)' }} /></div>
                </Link>
              );
            }) : <div className="empty" style={{ padding: 20 }}><Icon name="deploy" className="empty-icon" /><h3>No rollouts in flight</h3><p>Ship something when you’re ready. The blast radius will be on the preview.</p></div>}
          </div>
        </section>
      </div>

      {!plan || plan === 'free' ? (
        <div className="upgrade-strip">
          <div><span className="eyebrow">Free dock</span><b>You’re seeing the operational surface. Module 1 + 2 incidents are free.</b><span>Pro unlocks 66 more labs, 18 incidents, deploy/rollback, full logs, and Recovery.</span></div>
          <Link href="/pricing" className="btn btn-primary">See Pro <Icon name="arrowRight" size={13} /></Link>
        </div>
      ) : null}
    </div>
  );
}
