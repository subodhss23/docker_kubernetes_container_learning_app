'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { CoverageMatrix, Gauge } from '@/components/charts/Charts';
import { backupPosture, coverageMatrix } from '@/lib/sim/selectors';
import { fmtBytes, relTime } from '@/lib/format';

export default function RecoveryClient() {
  const { state, apply, toast } = useSim();
  const [tab, setTab] = useState('overview');
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [selectedRp, setSelectedRp] = useState(null);
  const [target, setTarget] = useState('staging-usw2');
  const [namespace, setNamespace] = useState('data');
  const [confirmText, setConfirmText] = useState('');
  const [selectedCell, setSelectedCell] = useState(null);
  const posture = backupPosture(state);
  const matrix = coverageMatrix(state);
  const rps = state.backups.restorePoints;
  const runs = state.backups.runs;
  const policies = state.backups.policies;
  const drills = state.backups.drills;
  const restores = state.backups.restores;
  const selected = selectedRp ? rps.find((r) => r.id === selectedRp) : rps[0];
  const etcd = selected?.dataClass === 'etcd';
  const canRestore = confirmText.trim().toLowerCase() === (namespace || 'restore').toLowerCase();

  const policyDetail = selectedCell ? policies.find((p) => p.id === selectedCell.policyId) : null;

  const clusters = useMemo(() => state.clusters.map((c) => c.id), [state.clusters]);

  function runBackup(policy) {
    apply({ type: 'CREATE_BACKUP', policyId: policy.id, clusterId: policy.clusterId, dataClass: policy.dataClass });
    toast({ title: 'Backup started', message: `${policy.dataClass} backup for ${policy.clusterId} completed in the simulation. Now verify it.`, type: 'success' });
  }

  function verify(rp) {
    apply({ type: 'VERIFY_BACKUP', id: rp.id });
    toast({ title: 'Restore point verified', message: 'Checksum and manifest verification passed. That is better than “looks fine.”', type: 'success' });
  }

  function openRestore(rp) {
    setSelectedRp(rp.id);
    setTarget(rp.clusterId);
    setNamespace(rp.dataClass === 'pvc' ? 'data' : '');
    setConfirmText('');
    setRestoreOpen(true);
  }

  function doRestore() {
    if (!canRestore) {
      toast({ title: 'Type the target to confirm', message: 'Restores are destructive. Make the confirmation deliberate.', type: 'error' });
      return;
    }
    apply({ type: 'RESTORE_BACKUP', id: selected.id, target: `${target} / ${namespace || selected.dataClass}`, namespace: namespace || undefined, etcd });
    setRestoreOpen(false);
    toast({ title: 'Restore complete', message: `${selected.id} restored into ${target}${namespace ? ` / ${namespace}` : ''}. Verification passed; the audit pane has the record.`, type: 'success' });
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Disaster recovery / the worst day</span>
          <h1>Recovery</h1>
          <div className="sub">A backup you have never restored is a rumor. Coverage, retention, restore preflight, checksums, RPO/RTO, and drills that actually move the state.</div>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => apply({ type: 'RUN_DR_DRILL', name: 'On-demand restore drill' })}><Icon name="play" size={13} /> Run DR drill</button>
          <button className="btn btn-primary" onClick={() => { setSelectedRp(rps[0]?.id); setRestoreOpen(true); }}><Icon name="restore" size={13} /> Restore</button>
        </div>
      </div>

      <div className="recovery-strip">
        <div className="panel posture-hero">
          <Gauge value={posture.coverage} label="coverage" size={150} color={posture.coverage > 0.8 ? 'var(--lime)' : 'var(--amber)'} />
          <div>
            <span className="mono-label">Are we recoverable?</span>
            <h2>{posture.coverage > 0.8 ? 'Mostly. Prove it.' : 'Not yet.'}</h2>
            <p>{posture.healthy}/{posture.total} policies inside their window. RPO actual {posture.rpoActual}m / target {posture.rpoTarget}m. Last drill: {posture.lastDrill ? `${relTime(posture.lastDrill.ranAt, Date.parse(state.clock))} · ${posture.lastDrill.score}/100` : 'never run'}.</p>
          </div>
        </div>
        <div className="panel mini-summary"><span>Restore points</span><b>{rps.length}</b><em>{rps.filter((r) => r.verified).length} verified</em></div>
        <div className="panel mini-summary"><span>Last snapshot</span><b>{relTime(posture.lastSnapshot, Date.parse(state.clock))}</b><em>etcd · prod use1</em></div>
        <div className="panel mini-summary"><span>Restores</span><b>{restores.length}</b><em>{restores.filter((r) => r.status === 'Succeeded').length} clean</em></div>
        <div className="panel mini-summary"><span>Failed runs</span><b>{runs.filter((r) => r.status === 'Failed').length}</b><em>visible, not buried</em></div>
      </div>

      <div className="segmented obs-tabs">
        {['overview', 'policies', 'runs', 'restore points', 'drills'].map((t) => <button key={t} data-active={tab === t} onClick={() => setTab(t)}>{t}</button>)}
      </div>

      {tab === 'overview' ? (
        <div className="grid grid-12" style={{ marginTop: 14 }}>
          <section className="panel col-7">
            <div className="panel-head"><div className="panel-title"><h3>Coverage matrix</h3><span className="unit">cluster × data class</span></div><span className="badge ghost">click a cell</span></div>
            <div className="panel-body"><CoverageMatrix matrix={matrix} onCell={(row, cell) => setSelectedCell({ ...cell, clusterId: row.clusterId })} /></div>
          </section>
          <section className="panel col-5">
            <div className="panel-head"><div className="panel-title"><h3>Policy detail</h3></div></div>
            <div className="panel-body">
              {selectedCell && policyDetail ? (
                <div className="stack" style={{ gap: 8 }}>
                  <div className="row"><span className={`badge ${selectedCell.status === 'Healthy' ? 'lime' : selectedCell.status === 'Stale' ? 'coral' : 'amber'}`}>{selectedCell.status}</span><span className="mono">{selectedCell.clusterId}</span><span className="badge ghost">{selectedCell.dataClass}</span></div>
                  <dl className="kv"><dt>schedule</dt><dd className="mono">{policyDetail.schedule}</dd><dt>retention</dt><dd>{policyDetail.retentionDays} days</dd><dt>target</dt><dd className="mono" style={{ fontSize: 10 }}>{policyDetail.target}</dd><dt>encrypted</dt><dd>{policyDetail.encrypted ? 'yes' : 'no'}</dd><dt>immutable</dt><dd>{policyDetail.immutable ? 'yes' : 'no'}</dd><dt>last success</dt><dd>{relTime(policyDetail.lastSuccessAt, Date.parse(state.clock))}</dd></dl>
                  <button className="btn btn-primary btn-sm" onClick={() => runBackup(policyDetail)}>Run now</button>
                </div>
              ) : <div className="empty" style={{ padding: 20 }}><Icon name="recovery" className="empty-icon" /><h3>Pick a cell</h3><p>Every cell has a schedule, a last success, and a reason it might not be enough.</p></div>}
            </div>
          </section>
          <section className="panel col-12">
            <div className="panel-head"><div className="panel-title"><h3>Recent restore history</h3></div></div>
            <div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>Restore point</th><th>Target</th><th>Status</th><th>Verification</th><th>When</th><th>By</th></tr></thead><tbody>{restores.map((r) => <tr key={r.id}><td className="mono">{r.id}</td><td className="mono">{r.restorePointId}</td><td className="mono">{r.target}</td><td><span className={`badge ${r.status === 'Succeeded' ? 'lime' : 'amber'}`}>{r.status}</span></td><td>{r.verification}</td><td className="mono">{relTime(r.startedAt, Date.parse(state.clock))}</td><td>{r.requestedBy}</td></tr>)}</tbody></table></div>
          </section>
        </div>
      ) : null}

      {tab === 'policies' ? (
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><div className="panel-title"><h3>Backup policies</h3><span className="unit">{policies.length}</span></div><Link href="/ops/incidents/inc-13" className="panel-link">Backup window incident</Link></div>
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Cluster</th><th>Data class</th><th>Schedule</th><th>Retention</th><th>Target</th><th>Last success</th><th>Status</th><th /></tr></thead><tbody>{policies.map((p) => <tr key={p.id}><td className="mono">{p.clusterId}</td><td className="mono">{p.dataClass}</td><td className="mono tiny">{p.schedule}</td><td className="mono">{p.retentionDays}d</td><td className="mono tiny">{p.target}</td><td className="mono">{relTime(p.lastSuccessAt, Date.parse(state.clock))}</td><td><span className={`status ${p.status === 'Healthy' ? 'healthy' : 'degraded'}`}><span className="dot" />{p.status}</span></td><td><button className="btn btn-sm" onClick={() => runBackup(p)}>Run now</button></td></tr>)}</tbody></table></div>
        </section>
      ) : null}

      {tab === 'runs' ? (
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><div className="panel-title"><h3>Backup runs</h3><span className="unit">{runs.length}</span></div></div>
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Run</th><th>Cluster</th><th>Type</th><th>Status</th><th>Size</th><th>Checksum</th><th>Verified</th><th>When</th><th>Error</th></tr></thead><tbody>{runs.slice(0, 30).map((r) => <tr key={r.id}><td className="mono">{r.id}</td><td className="mono">{r.clusterId}</td><td className="mono">{r.dataClass}</td><td><span className={`badge ${r.status === 'Succeeded' ? 'lime' : r.status === 'Failed' ? 'coral' : 'amber'}`}>{r.status}</span></td><td className="mono">{fmtBytes(r.sizeBytes)}</td><td className="mono tiny">{r.checksum}</td><td>{r.verified ? 'yes' : 'no'}</td><td className="mono">{relTime(r.startedAt, Date.parse(state.clock))}</td><td className="tiny dim">{r.error || '—'}</td></tr>)}</tbody></table></div>
        </section>
      ) : null}

      {tab === 'restore points' ? (
        <section className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head"><div className="panel-title"><h3>Restore points</h3><span className="unit">{rps.length}</span></div><span className="badge ghost">checksums matter</span></div>
          <div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>Cluster</th><th>Type</th><th>Scope</th><th>Size</th><th>Verified</th><th>Drill</th><th>Created</th><th /></tr></thead><tbody>{rps.map((r) => <tr key={r.id}><td className="mono">{r.id}</td><td className="mono">{r.clusterId}</td><td className="mono">{r.dataClass}</td><td className="tiny dim">{r.scope.join(', ')}</td><td className="mono">{fmtBytes(r.sizeBytes)}</td><td>{r.verified ? <span className="status healthy"><span className="dot" />yes</span> : <span className="status degraded"><span className="dot" />no</span>}</td><td className="mono tiny">{r.restoreDrill}</td><td className="mono">{relTime(r.createdAt, Date.parse(state.clock))}</td><td className="row"><button className="btn btn-sm btn-ghost" onClick={() => verify(r)}>Verify</button><button className="btn btn-sm btn-primary" onClick={() => openRestore(r)}>Restore</button></td></tr>)}</tbody></table></div>
        </section>
      ) : null}

      {tab === 'drills' ? (
        <div className="grid grid-12" style={{ marginTop: 14 }}>
          <section className="panel col-7">
            <div className="panel-head"><div className="panel-title"><h3>DR drills</h3><span className="unit">{drills.length}</span></div><button className="btn btn-sm btn-primary" onClick={() => apply({ type: 'RUN_DR_DRILL', name: 'Operator-initiated drill' })}>Run a drill</button></div>
            <div className="panel-body stack">{drills.map((d) => <div className="drill-row" key={d.id}><div><span className={`badge ${d.status === 'Passed' ? 'lime' : d.status === 'Scheduled' ? 'amber' : 'ghost'}`}>{d.status}</span><b>{d.name}</b><span>{d.ranAt ? relTime(d.ranAt, Date.parse(state.clock)) : 'not scheduled'}</span></div><div className="row"><span className="mono tiny">RPO {d.rpoMinutes ?? '—'}m</span><span className="mono tiny">RTO {d.rtoMinutes ?? '—'}m</span><span className="mono tiny">{d.score ? `${d.score}/100` : '—'}</span></div></div>)}</div>
          </section>
          <section className="panel col-5">
            <div className="panel-head"><div className="panel-title"><h3>What a drill proves</h3></div></div>
            <div className="panel-body"><ul className="dot-list"><li>The snapshot restores, not just uploads.</li><li>The checksum matches the data you think you have.</li><li>The app starts and serves a smoke request.</li><li>RTO is measured, not aspirational.</li><li>The next person can repeat it from the runbook.</li></ul><div className="callout warn" style={{ marginTop: 12 }}>A drill that only checks “backup exists” is a checkbox. This sim asks for a real restore and a verification result.</div></div>
          </section>
        </div>
      ) : null}

      {policyDetail && tab === 'overview' ? <div className="callout" style={{ marginTop: 12 }}><b>{policyDetail.clusterId} / {policyDetail.dataClass}:</b> last success {relTime(policyDetail.lastSuccessAt, Date.parse(state.clock))} · retention {policyDetail.retentionDays}d · {policyDetail.encrypted ? 'encrypted' : 'not encrypted'} · {policyDetail.immutable ? 'immutable' : 'mutable'}.</div> : null}

      {restoreOpen ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setRestoreOpen(false)}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-label="Restore wizard">
            <div className="modal-head"><div><span className="eyebrow">Restore / preflight</span><h2>Put the data back.</h2></div><span className="badge amber">destructive</span></div>
            <div className="modal-body stack">
              <div className="step-rail"><span className="active">1 · point</span><span className={selected ? 'active' : ''}>2 · target</span><span className={canRestore ? 'active' : ''}>3 · confirm</span><span>4 · verify</span></div>
              <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field"><label>Restore point</label><select className="select" value={selected?.id || ''} onChange={(e) => setSelectedRp(e.target.value)}>{rps.map((r) => <option key={r.id} value={r.id}>{r.id} · {r.clusterId} · {r.dataClass} · {r.verified ? 'verified' : 'unverified'}</option>)}</select></div>
                <div className="field"><label>Target cluster</label><select className="select" value={target} onChange={(e) => setTarget(e.target.value)}>{clusters.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
                <div className="field"><label>Target namespace</label><input className="input" value={namespace} onChange={(e) => setNamespace(e.target.value)} placeholder={selected?.dataClass === 'etcd' ? 'leave blank for control plane' : 'data'} /></div>
                <div className="field"><label>Data class</label><input className="input" value={selected?.dataClass || ''} readOnly /></div>
              </div>
              <div className="callout warn"><b>Preflight:</b> capacity available, target namespace {namespace || 'control-plane'} exists or will be created, {selected?.dataClass === 'etcd' ? 'control-plane API will be degraded during restore' : 'existing PVC data will be replaced'}. Type <span className="mono">{namespace || 'restore'}</span> to confirm.</div>
              <input className="input mono" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={`type ${namespace || 'restore'}`} aria-label="Type target to confirm" />
              <div className="check-row pass"><span className="check-mark pass"><Icon name="check" size={12} /></span><div><b>Checksum</b><span className="mono">{selected?.checksum}</span></div></div>
              <div className="check-row pass"><span className="check-mark pass"><Icon name="check" size={12} /></span><div><b>Verification plan</b><span>object counts, checksums, pod readiness, smoke request</span></div></div>
            </div>
            <div className="modal-foot"><button className="btn" onClick={() => setRestoreOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={doRestore} disabled={!canRestore}><Icon name="restore" size={13} /> Restore and verify</button></div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
