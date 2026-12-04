'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSim } from '@/components/sim/SimProvider';
import { INCIDENT_CATALOG } from '@/lib/content/incidents-catalog';
import Icon from '@/components/ui/Icon';
import { activeIncidents } from '@/lib/sim/selectors';
import { relTime, sevLabel } from '@/lib/format';

export default function IncidentsPage() {
  const sim = useSim();
  const router = useRouter();
  const { state, isPro, showPaywall } = sim;
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('all');
  const [status, setStatus] = useState('all');
  const [tag, setTag] = useState('all');

  const merged = useMemo(() => INCIDENT_CATALOG.map((meta) => ({ ...meta, ...(state.incidents.find((i) => i.id === meta.id) || {}) })), [state.incidents]);
  const allTags = useMemo(() => [...new Set(INCIDENT_CATALOG.flatMap((i) => i.tags))].sort(), []);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return merged.filter((i) => {
      if (severity !== 'all' && String(i.severity) !== severity) return false;
      if (status !== 'all' && i.status !== status) return false;
      if (tag !== 'all' && !i.tags.includes(tag)) return false;
      if (q && !`${i.title} ${i.summary} ${i.service} ${i.clusterId} ${i.tags.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => {
      const rank = { active: 0, available: 1, resolved: 2 };
      return (rank[a.status] ?? 3) - (rank[b.status] ?? 3) || a.severity - b.severity || a.id.localeCompare(b.id);
    });
  }, [merged, query, severity, status, tag]);

  const active = activeIncidents(state);
  const resolved = state.incidents.filter((i) => i.status === 'resolved').length;
  const available = state.incidents.filter((i) => i.status === 'available').length;

  function take(inc) {
    if (!isPro && !inc.free) {
      showPaywall(`Incident: ${inc.title}`);
      return;
    }
    if (inc.status === 'available') sim.apply({ type: 'START_INCIDENT', id: inc.id });
    router.push(`/ops/incidents/${inc.id}`);
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">On-call queue / Vela Systems</span>
          <h1>Incidents</h1>
          <div className="sub">The queue is the job. Every incident has evidence, checks, and a debrief. You can solve it in the embedded terminal or with the console actions — the state is the same.</div>
        </div>
        <div className="head-actions">
          <div className="stat-inline"><b>{active.length}</b><span>active</span></div>
          <div className="stat-inline"><b>{available}</b><span>queued</span></div>
          <Link href="/ops/postmortems" className="btn btn-ghost">Postmortems</Link>
          <div className="stat-inline"><b>{resolved}</b><span>resolved</span></div>
        </div>
      </div>

      <div className="incident-toolbar panel">
        <div className="search-input" style={{ flex: 1, minWidth: 220 }}>
          <Icon name="search" />
          <input className="input" placeholder="Search incident, service, cluster, tag…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search incidents" />
        </div>
        <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Filter severity">
          <option value="all">All severities</option>
          <option value="1">SEV1</option>
          <option value="2">SEV2</option>
          <option value="3">SEV3</option>
          <option value="4">SEV4</option>
        </select>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="available">Queued</option>
          <option value="resolved">Resolved</option>
        </select>
        <select className="select" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filter tag">
          <option value="all">All tags</option>
          {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {active.length ? (
        <div className="incident-active-grid">
          {active.map((inc) => (
            <div className="incident-active panel" key={inc.id}>
              <div className="spread"><span className={`sev sev-${inc.severity}`}><span className="dot" /> {sevLabel(inc.severity)}</span><span className="tiny dim">active · {relTime(inc.startedAt, Date.parse(state.clock))}</span></div>
              <h3>{inc.title}</h3>
              <p>{inc.summary}</p>
              <div className="row" style={{ gap: 6 }}>
                <span className="badge ghost">{inc.clusterId}</span>
                <span className="badge ghost">{inc.namespace}</span>
                {inc.free ? <span className="badge lime">free</span> : <span className="badge amber">pro</span>}
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <Link href={`/ops/incidents/${inc.id}`} className="btn btn-primary btn-sm">Open workspace <Icon name="arrowRight" size={13} /></Link>
                <span className="tiny dim">{inc.owner || 'unassigned'}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel empty" style={{ marginBottom: 16 }}>
          <Icon name="check" className="empty-icon" />
          <h3>No active incidents</h3>
          <p>The platform is quiet. Pick a queued incident and break something on purpose. That’s how the reps happen.</p>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <div className="panel-title"><h3>Queue</h3><span className="unit">{filtered.length} of {merged.length}</span></div>
          <span className="status neutral"><span className="dot" /> {isPro ? 'Pro unlocked' : 'Free tier · incidents 1-2'}</span>
        </div>
        <div className="incident-queue">
          {filtered.map((inc) => {
            const locked = !isPro && !inc.free;
            return (
              <div className={`incident-queue-row ${inc.status === 'active' ? 'is-active' : ''}`} key={inc.id}>
                <div className="iq-sev"><span className={`sev sev-${inc.severity}`}>{sevLabel(inc.severity)}</span></div>
                <div className="iq-main">
                  <div className="iq-title">
                    <button className="link-btn" onClick={() => take(inc)}>{inc.title}</button>
                    {locked ? <Icon name="lock" size={12} className="lock" /> : null}
                    {inc.status === 'active' ? <span className="badge amber">active</span> : inc.status === 'resolved' ? <span className="badge lime">resolved</span> : <span className="badge ghost">queued</span>}
                  </div>
                  <p>{inc.summary}</p>
                  <div className="row" style={{ gap: 5 }}>
                    <span className="tag">{inc.service}</span>
                    <span className="tag">{inc.clusterId}</span>
                    <span className="tag">{inc.namespace}</span>
                    {inc.tags.slice(0, 3).map((t) => <span className="tag" key={t}>{t}</span>)}
                  </div>
                </div>
                <div className="iq-meta">
                  <span className="mono tiny dim">{inc.status === 'active' ? relTime(inc.startedAt, Date.parse(state.clock)) : inc.status === 'resolved' ? 'resolved' : 'queued'}</span>
                  <button className="btn btn-sm" onClick={() => take(inc)}>{inc.status === 'active' ? 'Open' : inc.status === 'resolved' ? 'Review' : locked ? 'Unlock' : 'Take it'}</button>
                </div>
              </div>
            );
          })}
          {!filtered.length ? <div className="table-empty">No incidents match those filters. Clear one and try again.</div> : null}
        </div>
      </div>
    </div>
  );
}
