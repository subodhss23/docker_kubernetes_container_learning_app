'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import Terminal from '@/components/terminal/Terminal';
import { relTime, sevLabel } from '@/lib/format';

export default function IncidentWorkspace({ meta, content }) {
  const sim = useSim();
  const { state, isPro, plan } = sim;
  const [hints, setHints] = useState(0);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [copied, setCopied] = useState(null);
  const live = state.incidents.find((i) => i.id === meta.id) || meta;
  const checks = content?.checks ? sim.check(content.checks) : [];
  const pass = checks.length > 0 && checks.every((c) => c.passed);
  const active = live.status === 'active';
  const resolved = live.status === 'resolved';
  const locked = !isPro && !meta.free;

  const metrics = content?.signals?.metrics || [];
  const logs = content?.signals?.logs || [];
  const evidence = content?.signals?.evidence || [];
  const runbook = content?.runbook || [];
  const hintsData = content?.hints || [];
  const commands = content?.commands || [];
  const resolution = content?.resolution || {};
  const timeline = live.timeline || [];

  const statusLabel = resolved ? 'Resolved' : active ? (live.phase || 'Investigating') : 'Queued';

  function start() {
    if (locked) {
      sim.showPaywall(`Incident: ${meta.title}`);
      return;
    }
    sim.apply({ type: 'START_INCIDENT', id: meta.id });
    sim.toast({ title: 'Incident activated', message: `${meta.title} is now the simulation state. Read the evidence before you type.`, type: 'info' });
    sim.track('incident_opened', { incident_id: meta.id });
  }

  function resolve() {
    if (!pass) {
      sim.toast({ title: 'Not yet', message: 'The checks are not all green. Resolve the state, not the checklist.', type: 'warn' });
      return;
    }
    sim.apply({ type: 'RESOLVE_INCIDENT', id: meta.id, note: resolution.fix || 'Resolved by on-call.' });
    sim.completeIncident(meta.id, meta.severity === 1 ? 150 : 75);
    sim.track('incident_resolved', { incident_id: meta.id });
    setResolveOpen(true);
  }

  function copy(text, key) {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(null), 1600);
    });
  }

  return (
    <div className="page">
      <div className="incident-head">
        <div>
          <Link href="/ops/incidents" className="back-link"><Icon name="arrowRight" size={12} style={{ transform: 'rotate(180deg)' }} /> Incident queue</Link>
          <div className="row" style={{ marginTop: 10, gap: 8 }}>
            <span className={`sev sev-${meta.severity}`}><span className="dot" /> {sevLabel(meta.severity)}</span>
            <span className={`badge ${resolved ? 'lime' : active ? 'amber' : 'ghost'}`}>{statusLabel}</span>
            {meta.free ? <span className="badge lime">free</span> : <span className="badge amber">pro</span>}
          </div>
          <h1>{meta.title}</h1>
          <div className="incident-head-meta">
            <span className="mono">{meta.clusterId}</span><span className="sep">/</span><span className="mono">{meta.namespace}</span><span className="sep">/</span><span className="mono">{meta.service}</span>
            <span className="sep">·</span>
            <span>{live.owner || 'unassigned'}</span>
            <span className="sep">·</span>
            <span>{active ? `open ${relTime(live.startedAt, Date.parse(state.clock))}` : resolved ? 'resolved' : 'queued'}</span>
          </div>
        </div>
        <div className="head-actions">
          {!active && !resolved ? <button className="btn btn-primary" onClick={start}>Start incident <Icon name="arrowRight" size={14} /></button> : null}
          {active ? <button className="btn" onClick={() => sim.apply({ type: 'ACK_INCIDENT', id: meta.id })}><Icon name="check" size={14} /> Acknowledge</button> : null}
          <button className="btn btn-primary" onClick={resolve} disabled={!active || !pass || resolved}><Icon name="check" size={14} /> Resolve</button>
          <Link href={`/ops/incidents/${meta.id}/postmortem`} className="btn btn-ghost"><Icon name="edit" size={13} /> Postmortem</Link>
          <Link href={`/ops/observability?view=logs`} className="btn btn-ghost">Logs</Link>
        </div>
      </div>

      <div className="incident-layout">
        <div className="incident-main stack">
          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Sitrep</h3><span className="unit">{content?.sitrep?.startedAtLabel || '02:14 UTC'}</span></div></div>
            <div className="panel-body">
              <p className="incident-lede">{content?.sitrep?.headline || meta.summary}</p>
              <div className="sitrep-grid">
                <div><span className="mono-label">Customer impact</span><p>{content?.sitrep?.customerImpact || 'Not documented yet.'}</p></div>
                <div><span className="mono-label">Pager</span><p className="mono" style={{ fontSize: 10.5 }}>{content?.sitrep?.pager || '—'}</p></div>
                <div><span className="mono-label">Blast radius</span><p>{content?.sitrep?.blastRadius || '—'}</p></div>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Signals</h3><span className="unit">evidence, not vibes</span></div><Link href="/ops/observability" className="panel-link">Open telemetry</Link></div>
            <div className="panel-body">
              <div className="signal-grid">
                {metrics.map((m) => (
                  <div className={`signal ${m.status}`} key={m.label}>
                    <span>{m.label}</span>
                    <b>{m.value}<small>{m.unit}</small></b>
                  </div>
                ))}
              </div>
              <div className="incident-logs">
                {logs.map((l, i) => (
                  <div className={`incident-log ${l.level}`} key={i}>
                    <span className="il-level">{l.level.toUpperCase()}</span>
                    <span className="il-source">{l.source}</span>
                    <span className="il-msg">{l.message}</span>
                  </div>
                ))}
              </div>
              <ul className="dot-list" style={{ marginTop: 12 }}>{evidence.map((e) => <li key={e}>{e}</li>)}</ul>
              <div className="row" style={{ marginTop: 12 }}>
                {(content?.signals?.relatedTabs || []).map((t) => <Link key={t.href} href={t.href} className="btn btn-sm btn-ghost">{t.label} <Icon name="arrowRight" size={12} /></Link>)}
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Runbook excerpt</h3></div><span className="badge ghost">read the why, not just the command</span></div>
            <div className="panel-body">
              <div className="runbook">
                {runbook.map((r, i) => (
                  <details key={r.title} open={i === 0}>
                    <summary><span className="tag">0{i + 1}</span>{r.title}</summary>
                    <p>{r.body}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Hints</h3><span className="unit">nudge → strategy → concrete</span></div><button className="btn btn-sm" onClick={() => setHints((h) => Math.min(hintsData.length, h + 1))} disabled={hints >= hintsData.length}>Reveal next hint</button></div>
            <div className="panel-body stack" style={{ gap: 8 }}>
              {hints === 0 ? <div className="muted small">Try it before you reveal. The first hint usually names the evidence, not the fix.</div> : hintsData.slice(0, hints).map((h, i) => (
                <div className="hint" key={i}><span className="tag">hint {i + 1}</span><p>{h}</p></div>
              ))}
            </div>
          </section>

          {resolved && resolution.rootCause ? (
            <section className="panel resolution-panel">
              <div className="panel-head"><div className="panel-title"><h3>Resolution</h3><span className="badge lime">closed</span></div></div>
              <div className="panel-body">
                <div className="sitrep-grid">
                  <div><span className="mono-label">Root cause</span><p>{resolution.rootCause}</p></div>
                  <div><span className="mono-label">Fix</span><p>{resolution.fix}</p></div>
                  <div><span className="mono-label">Watch</span><p>{resolution.watch}</p></div>
                </div>
                <blockquote className="postmortem">{resolution.postmortem}</blockquote>
                <div className="callout" style={{ marginTop: 12 }}><b>Transferable lesson:</b> {resolution.lesson}</div>
              </div>
            </section>
          ) : null}
        </div>

        <div className="incident-rail">
          <section className="panel terminal-panel">
            <div className="panel-head"><div className="panel-title"><h3>Incident terminal</h3><span className="unit">{meta.clusterId} / {meta.namespace}</span></div><span className="status info"><span className="dot" /> shared state</span></div>
            <div className="panel-body" style={{ padding: 0 }}>
              <Terminal initialContext={{ clusterId: meta.clusterId, namespace: meta.namespace }} compact height="380px" onCommand={(line) => sim.track('terminal_command_run', { family: line.split(' ')[0], context: 'incident' })} />
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Checks</h3><span className="unit">{checks.filter((c) => c.passed).length}/{checks.length}</span></div><button className="btn btn-sm" onClick={() => sim.apply({ type: 'TICK' })}>Re-check</button></div>
            <div className="panel-body stack" style={{ gap: 8 }}>
              {checks.length ? checks.map((c) => (
                <div className={`check-row ${c.passed ? 'pass' : 'fail'}`} key={c.id}>
                  <span className={`check-mark ${c.passed ? 'pass' : 'fail'}`}>{c.passed ? <Icon name="check" size={12} /> : <Icon name="x" size={12} />}</span>
                  <div><b>{c.label}</b><span>{c.detail}</span></div>
                </div>
              )) : <div className="muted small">Start the incident to activate checks.</div>}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Solve it</h3><span className="unit">copy or type</span></div></div>
            <div className="panel-body stack" style={{ gap: 7 }}>
              {commands.map((cmd, i) => (
                <div className="command-row" key={i}>
                  <code>{cmd}</code>
                  <button className="copy-btn" onClick={() => copy(cmd, i)} aria-label={`Copy command ${i + 1}`}><Icon name={copied === i ? 'check' : 'copy'} size={13} /></button>
                </div>
              ))}
              <p className="tiny dim" style={{ marginTop: 4 }}>The commands are the suggested path, not the only one. The checks are the source of truth.</p>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Timeline</h3></div></div>
            <div className="panel-body">
              <div className="timeline-list">
                {timeline.length ? timeline.slice(-8).map((t, i) => (
                  <div className="tl-row" key={i}><span className="tl-dot" /><span className="tl-time mono">{new Date(t.ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })}</span><span>{t.text}</span></div>
                )) : <span className="muted small">No timeline yet. Start the incident.</span>}
              </div>
            </div>
          </section>
        </div>
      </div>

      {resolveOpen ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setResolveOpen(false)}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-label="Incident resolved">
            <div className="modal-head">
              <div><span className="eyebrow">Debrief / {meta.id}</span><h2>Incident resolved.</h2></div>
              <span className="badge lime">closed</span>
            </div>
            <div className="modal-body stack">
              <p className="muted" style={{ fontSize: 13, lineHeight: 1.65 }}>{resolution.verify}</p>
              <div className="callout"><b>Root cause:</b> {resolution.rootCause}</div>
              <div className="postmortem">{resolution.postmortem}</div>
              <div className="callout warn"><b>Watch next:</b> {resolution.watch}</div>
            </div>
            <div className="modal-foot">
              <Link href="/ops/incidents" className="btn">Back to queue</Link>
              <Link href={`/ops/incidents/${meta.id}/postmortem`} className="btn">Write postmortem</Link>
              <Link href="/ops/academy" className="btn btn-primary">Keep the streak <Icon name="arrowRight" size={14} /></Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
