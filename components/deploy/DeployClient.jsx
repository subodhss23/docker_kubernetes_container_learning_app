'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { revisionDiff, serviceCatalog } from '@/lib/sim/selectors';
import { relTime } from '@/lib/format';

const REGIONS = ['staging-usw2', 'prod-use1', 'prod-euw1', 'prod-apse1'];

export default function DeployClient() {
  const { state, apply, toast } = useSim();
  const services = serviceCatalog(state);
  const [service, setService] = useState('checkout-api');
  const [tag, setTag] = useState('v2.14.1');
  const [strategy, setStrategy] = useState('Canary');
  const [regions, setRegions] = useState(['prod-use1', 'prod-euw1', 'prod-apse1']);
  const [step, setStep] = useState(25);
  const [preview, setPreview] = useState(false);

  const selected = services.find((s) => s.name === service) || services[0];
  const workloads = state.workloads.filter((w) => w.name === service);
  const image = state.images.find((i) => i.repo === `vela/${service}`) || state.images.find((i) => i.repo === selected?.image);
  const tags = useMemo(() => {
    const set = new Set(state.images.filter((i) => i.repo === selected?.image).map((i) => i.tag));
    if (service === 'checkout-api') set.add('v2.15.0-bad');
    if (service === 'identity-api') set.add('v2.21.1');
    return [...set].sort();
  }, [state.images, selected?.image, service]);
  const current = workloads.find((w) => w.clusterId === 'prod-use1');
  const currentRevision = current?.revisions?.[current.revisions.length - 1];
  const prevRevision = current?.revisions?.[current.revisions.length - 2];
  const diff = revisionDiff(prevRevision, currentRevision);
  const activeFreeze = state.changeFreezes.find((f) => f.active);
  const recent = state.rollouts.filter((r) => r.service === service).slice(0, 6);
  const rollout = state.rollouts.find((r) => r.service === service && ['Progressing', 'Paused', 'Failed'].includes(r.status));
  const totalPods = workloads.reduce((a, w) => a + w.replicas, 0);

  const preflight = [
    { label: 'Image scan', value: image?.severity === 'critical' ? 'critical finding' : image?.severity === 'high' ? 'high finding' : 'clean or low', pass: !['critical', 'high'].includes(image?.severity), detail: image ? `${image.repo}:${image.tag}` : 'registry metadata missing' },
    { label: 'Backup age', value: current ? `${Math.round((Date.parse(state.clock) - Date.parse(state.clusters.find((c) => c.id === 'prod-use1')?.lastEtcdSnapshot || state.clock)) / 3600000)}h` : '—', pass: true, detail: 'last etcd snapshot for prod-use1' },
    { label: 'Capacity headroom', value: 'ok', pass: true, detail: 'requests fit on current workers' },
    { label: 'Change freeze', value: activeFreeze ? activeFreeze.name : 'none active', pass: !activeFreeze, detail: activeFreeze ? 'production changes require an override' : 'no active freeze' },
  ];

  function toggleRegion(r) {
    setRegions((rs) => (rs.includes(r) ? rs.filter((x) => x !== r) : [...rs, r]));
  }

  function start() {
    if (!regions.length) {
      toast({ title: 'Pick a region', message: 'A rollout with no regions is just a meeting.', type: 'error' });
      return;
    }
    apply({ type: 'START_ROLLOUT', service, tag, strategy, regions });
    setPreview(false);
    toast({ title: 'Rollout started', message: `${service}:${tag} is rolling to ${regions.join(', ')}. Watch the pods, not the progress bar.`, type: 'success' });
  }

  function promote() {
    if (!rollout) return;
    apply({ type: 'PROMOTE_CANARY', id: rollout.id });
    toast({ title: 'Canary promoted', message: 'The next step is live. The error rate gets a vote now.', type: 'info' });
  }

  function pause() {
    if (!rollout) return;
    apply({ type: 'PAUSE_ROLLOUT', id: rollout.id });
    toast({ title: 'Rollout paused', message: 'In-flight pods are left where they are. Take your time.', type: 'warn' });
  }

  function abort() {
    if (!rollout) return;
    apply({ type: 'ABORT_ROLLOUT', id: rollout.id });
    toast({ title: 'Rollout aborted', message: 'The previous revision is being restored. Verify it with pods and metrics.', type: 'warn' });
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Release engineering / multi-region</span>
          <h1>Deploy</h1>
          <div className="sub">Canary, pause, abort, promote, roll back. Preflight tells you what could hurt; the revision diff tells you what actually changed.</div>
        </div>
        <div className="head-actions">
          <span className="badge ghost">{workloads.length} regions</span>
          <span className={`badge ${rollout ? 'amber' : 'lime'}`}>{rollout ? rollout.status : 'no active rollout'}</span>
        </div>
      </div>

      {activeFreeze ? <div className="incident-banner"><div className="incident-banner-sev"><span className="badge amber">freeze</span></div><div className="incident-banner-copy"><b>{activeFreeze.name}</b><span>{activeFreeze.scope} · starts {relTime(activeFreeze.startsAt, Date.parse(state.clock))} · override requires a reason and is audited</span></div><button className="btn btn-sm" onClick={() => apply({ type: 'TOGGLE_CHANGE_FREEZE', id: activeFreeze.id })}>Override</button></div> : null}

      <div className="deploy-top">
        <section className="panel">
          <div className="panel-head"><div className="panel-title"><h3>Release target</h3><span className="unit">{totalPods} pods across {workloads.length} regions</span></div></div>
          <div className="panel-body">
            <div className="deploy-form">
              <div className="field"><label htmlFor="deploy-service">Service</label><select id="deploy-service" className="select" value={service} onChange={(e) => { setService(e.target.value); setTag(tags[0] || 'v1'); }}>{services.map((s) => <option key={s.name} value={s.name}>{s.name} · {s.team} · {s.namespace}</option>)}</select></div>
              <div className="field"><label htmlFor="deploy-tag">Image tag</label><select id="deploy-tag" className="select" value={tag} onChange={(e) => setTag(e.target.value)}>{tags.map((t) => <option key={t} value={t}>{t}{t.includes('bad') ? ' · known bad' : ''}</option>)}</select></div>
              <div className="field"><span className="label" id="deploy-strategy-label">Strategy</span><div className="btn-group" role="group" aria-labelledby="deploy-strategy-label">{['Canary', 'RollingUpdate', 'BlueGreen'].map((s) => <button key={s} className="btn" data-active={strategy === s} onClick={() => setStrategy(s)}>{s === 'RollingUpdate' ? 'Rolling' : s === 'BlueGreen' ? 'Blue-green' : 'Canary'}</button>)}</div></div>
              <div className="field"><label htmlFor="deploy-step">Canary step</label><input id="deploy-step" className="input" type="number" min="5" max="50" value={step} onChange={(e) => setStep(Number(e.target.value))} disabled={strategy !== 'Canary'} /></div>
            </div>
            <div className="chip-row" style={{ marginTop: 12 }}>
              {REGIONS.map((r) => <button key={r} className="chip" data-active={regions.includes(r)} onClick={() => toggleRegion(r)}>{r}</button>)}
            </div>
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn btn-primary" onClick={() => setPreview(true)}>Preview rollout <Icon name="arrowRight" size={13} /></button>
              <span className="tiny dim">This will create or replace {totalPods} pods across {regions.length} regions.</span>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-title"><h3>Preflight</h3><span className="unit">what could hurt</span></div><span className={`badge ${preflight.every((p) => p.pass) ? 'lime' : 'amber'}`}>{preflight.filter((p) => p.pass).length}/{preflight.length} pass</span></div>
          <div className="panel-body stack" style={{ gap: 8 }}>
            {preflight.map((p) => <div className={`check-row ${p.pass ? 'pass' : 'fail'}`} key={p.label}><span className={`check-mark ${p.pass ? 'pass' : 'fail'}`}>{p.pass ? <Icon name="check" size={12} /> : <Icon name="alert" size={12} />}</span><div><b>{p.label}</b><span>{p.value} · {p.detail}</span></div></div>)}
          </div>
        </section>
      </div>

      {rollout ? (
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><div className="panel-title"><h3>Active rollout</h3><span className="unit">{rollout.service} · {rollout.strategy}</span></div><span className={`badge ${rollout.status === 'Failed' ? 'coral' : rollout.status === 'Paused' ? 'amber' : 'ice'}`}>{rollout.status}</span></div>
          <div className="panel-body">
            <div className="rollout-head">
              <div><span className="mono-label">current revision</span><b className="mono">rev {rollout.currentRevision}</b></div>
              <div><span className="mono-label">target revision</span><b className="mono">rev {rollout.targetRevision}</b></div>
              <div><span className="mono-label">canary</span><b className="mono">{rollout.canaryPercent || 0}%</b></div>
              <div><span className="mono-label">regions</span><b className="mono">{rollout.regions?.join(', ')}</b></div>
            </div>
            <div className="rollout-steps">{rollout.steps?.map((s, i) => <div className={`rollout-step ${i < rollout.currentStep ? 'done' : i === rollout.currentStep ? 'active' : ''}`} key={i}><span>{s}%</span><i /></div>)}</div>
            <div className="callout warn" style={{ marginTop: 12 }}>{rollout.reason}</div>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn btn-primary" onClick={promote} disabled={rollout.status !== 'Progressing'}>Promote <Icon name="arrowRight" size={13} /></button>
              <button className="btn" onClick={pause} disabled={rollout.status !== 'Progressing'}>Pause</button>
              <button className="btn btn-danger" onClick={abort}>Abort + roll back</button>
            </div>
          </div>
        </section>
      ) : null}

      <div className="grid grid-12" style={{ marginTop: 14 }}>
        <section className="panel col-8">
          <div className="panel-head"><div className="panel-title"><h3>Regions</h3><span className="unit">{service}</span></div></div>
          <div className="panel-body flush">
            <table className="data-table">
              <thead><tr><th>Region / cluster</th><th>Replicas</th><th>Version</th><th>Health</th><th>Progress</th><th>Strategy</th><th /></tr></thead>
              <tbody>{workloads.map((w) => {
                const pct = w.replicas ? Math.round((w.readyReplicas / w.replicas) * 100) : 100;
                return <tr key={w.id}><td><span className="name mono">{w.clusterId}</span><span className="sub">{w.namespace}</span></td><td className="mono">{w.readyReplicas}/{w.replicas}</td><td className="mono">{w.imageTag}</td><td><span className={`status ${w.status === 'Available' ? 'healthy' : 'degraded'}`}><span className="dot" />{w.status}</span></td><td><div className="meter-row"><div className="meter"><i style={{ width: `${pct}%` }} /></div><span className="num">{pct}%</span></div></td><td className="mono tiny">{w.strategyState?.type} {w.strategyState?.canaryPercent ? `${w.strategyState.canaryPercent}%` : ''}</td><td><button className="btn btn-sm btn-ghost" onClick={() => apply({ type: 'ROLLBACK_REVISION', id: w.id, revision: Math.max(1, w.revision - 1) })}>Rollback</button></td></tr>;
              })}</tbody>
            </table>
          </div>
        </section>
        <section className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Revision diff</h3><span className="unit">current vs previous</span></div></div>
          <div className="panel-body"><div className="stack" style={{ gap: 5 }}>{diff.map((d) => <div className={`diff-row ${d.changed ? 'changed' : ''}`} key={d.field}><span>{d.field}</span><code>{d.changed ? `${d.from} → ${d.to}` : d.to}</code></div>)}</div></div>
        </section>
        <section className="panel col-12">
          <div className="panel-head"><div className="panel-title"><h3>Recent rollouts</h3></div><Link href="/ops/incidents" className="panel-link">Incidents</Link></div>
          <div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>Service</th><th>Strategy</th><th>Status</th><th>Started by</th><th>When</th><th>Regions</th><th>Reason</th></tr></thead><tbody>{recent.map((r) => <tr key={r.id}><td className="mono">{r.id}</td><td>{r.service}</td><td>{r.strategy}</td><td><span className={`badge ${r.status === 'Succeeded' ? 'lime' : r.status === 'Failed' ? 'coral' : r.status === 'Paused' ? 'amber' : 'ice'}`}>{r.status}</span></td><td>{r.startedBy}</td><td className="mono">{relTime(r.startedAt, Date.parse(state.clock))}</td><td className="mono tiny">{r.regions?.join(', ')}</td><td className="tiny dim">{r.reason}</td></tr>)}</tbody></table></div>
        </section>
      </div>

      {preview ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setPreview(false)}><div className="modal" role="dialog" aria-modal="true" aria-label="Preview rollout"><div className="modal-head"><div><span className="eyebrow">Preview / blast radius</span><h2>Ship {service}:{tag}?</h2></div><span className="badge amber">{strategy}</span></div><div className="modal-body stack"><div className="callout"><b>{totalPods} pods</b> across {regions.length} regions. {strategy === 'Canary' ? `Start at ${step}% and promote only if health holds.` : 'Replace all pods in the selected regions.'}</div><dl className="kv"><dt>Service</dt><dd className="mono">{service}</dd><dt>Regions</dt><dd className="mono">{regions.join(', ')}</dd><dt>Image</dt><dd className="mono">{selected?.image}:{tag}</dd><dt>Preflight</dt><dd>{preflight.filter((p) => p.pass).length}/{preflight.length} passing</dd></dl>{tag.includes('bad') ? <div className="error-box">This tag is known bad. The canary will fail and you will need to roll back. That is allowed — that is the lab.</div> : null}</div><div className="modal-foot"><button className="btn" onClick={() => setPreview(false)}>Cancel</button><button className="btn btn-primary" onClick={start}>Start rollout <Icon name="arrowRight" size={13} /></button></div></div></div>
      ) : null}
    </div>
  );
}
