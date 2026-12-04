'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { ASSESSMENTS, CAPSTONES, LESSONS, MODULES } from '@/lib/content/catalog';
import { progressStats } from '@/lib/sim/selectors';

export default function AcademyPage() {
  const { isPro, progress, showPaywall } = useSim();
  const stats = progressStats(progress);
  const [filter, setFilter] = useState('all');
  const completed = progress.lessons || {};
  const nextLesson = LESSONS.find((l) => !completed[l.id] && (l.free || isPro)) || LESSONS[0];
  const totalMinutes = MODULES.reduce((a, m) => a + m.minutes, 0) + 20 * 75 + 12 * 60 + 4 * 60 + 4 * 60;
  const moduleDone = (m) => m.lessons.filter((l) => completed[l.id]).length;
  const reviewSeen = Object.keys(progress.reviews || {}).length;
  const filteredModules = MODULES.filter((m) => {
    if (filter === 'free') return m.free;
    if (filter === 'containers') return m.number <= 9;
    if (filter === 'operations') return m.number >= 10;
    return true;
  });

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Academy / the 100-hour path</span>
          <h1>Academy</h1>
          <div className="sub">Twelve modules, 72 labs, 20 incidents, three capstones, two practical assessments. The first module is free. The rest is Operator. No videos, no quiz mill.</div>
        </div>
        <div className="head-actions">
          <div className="readiness"><div className="readiness-ring"><span>{stats.readiness}%</span></div><div><b>readiness</b><span>{stats.lessons}/72 labs · {stats.incidents}/20 incidents</span></div></div>
          <Link href={`/ops/academy/${nextLesson.moduleId}/${nextLesson.id}`} className="btn btn-primary">Continue <Icon name="arrowRight" size={14} /></Link>
        </div>
      </div>

      <div className="academy-stats">
        <div className="panel mini-summary"><span>Modules</span><b>{MODULES.length}</b><em>{MODULES.filter((m) => moduleDone(m) === 6).length} complete</em></div>
        <div className="panel mini-summary"><span>Labs passed</span><b>{stats.lessons}/72</b><em>{Math.round((stats.lessons / 72) * 100)}%</em></div>
        <div className="panel mini-summary"><span>XP</span><b>{stats.xp}</b><em>{stats.minutes} minutes invested</em></div>
        <div className="panel mini-summary"><span>Path time</span><b>100h</b><em>{Math.round(totalMinutes / 60)}h content + incidents</em></div>
        <div className="panel mini-summary"><span>Plan</span><b>{isPro ? 'Operator' : 'Apprentice'}</b><em>{isPro ? 'all modules unlocked' : 'Module 1 + 2 incidents'}</em></div>
      </div>

      <div className="academy-controls">
        <div className="chip-row">
          {[['all', 'All modules'], ['free', 'Free'], ['containers', 'Containers'], ['operations', 'Operations']].map(([id, label]) => (
            <button key={id} className="chip" data-active={filter === id} onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>
        <span className="tiny dim">Progress is local to this browser. The production path moves it to Postgres.</span>
      </div>

      <div className="module-list">
        {filteredModules.map((m) => {
          const done = moduleDone(m);
          const locked = !m.free && !isPro;
          return (
            <div className={`module-row ${locked ? 'locked' : ''}`} key={m.id}>
              <div className="module-row-num">{String(m.number).padStart(2, '0')}</div>
              <div className="module-row-main">
                <div className="row"><Link href={`/ops/academy/${m.id}`} className="module-row-title">{m.title}</Link>{m.free ? <span className="badge lime">free</span> : locked ? <span className="badge amber"><Icon name="lock" size={10} /> pro</span> : <span className="badge ghost">pro</span>}</div>
                <p>{m.promise}</p>
                <div className="row" style={{ gap: 5 }}>{m.skills.slice(0, 4).map((s) => <span className="tag" key={s}>{s}</span>)}<span className="tag">{m.minutes} min</span></div>
              </div>
              <div className="module-row-progress">
                <div className="meter"><i style={{ width: `${(done / 6) * 100}%` }} /></div>
                <span className="mono tiny">{done}/6 · {m.minutes}m</span>
              </div>
              <div className="module-row-action">
                {locked ? <button className="btn btn-sm" onClick={() => showPaywall(`Module ${m.number}: ${m.title}`)}>Unlock</button> : <Link href={`/ops/academy/${m.id}`} className="btn btn-sm">Open <Icon name="arrowRight" size={12} /></Link>}
              </div>
            </div>
          );
        })}
        {!filteredModules.length ? <div className="table-empty">No modules in that view. Try All modules.</div> : null}
      </div>

      <div className="section-divider"><span>Capstones</span><span className="line" /></div>
      <div className="cards-3">
        {CAPSTONES.map((c) => {
          const done = Boolean(progress.capstones?.[c.id]);
          return (
            <div className={`panel capstone-card ${done ? 'done' : ''}`} key={c.id}>
              <div className="spread"><span className="badge ghost">Capstone</span><span className="mono tiny">{c.minutes}m</span></div>
              <h3>{c.title}</h3>
              <p>{c.summary}</p>
              <div className="row" style={{ gap: 5 }}>{c.skills.map((s) => <span className="tag" key={s}>{s}</span>)}</div>
              <div className="spread" style={{ marginTop: 'auto' }}>
                <span className={`badge ${done ? 'lime' : isPro ? 'ghost' : 'amber'}`}>{done ? 'passed' : isPro ? 'ready' : 'pro'}</span>
                {isPro ? <Link href={`/ops/academy/${c.id}`} className="btn btn-sm btn-primary">Open <Icon name="arrowRight" size={12} /></Link> : <button className="btn btn-sm" onClick={() => showPaywall(c.title)}>Unlock</button>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="section-divider"><span>Assessments & review</span><span className="line" /></div>
      <div className="cards-2">
        {ASSESSMENTS.map((a) => <div className="panel assessment-card" key={a.id}><div className="spread"><span className="badge amber">Practical</span><span className="mono tiny">{a.minutes}m</span></div><h3>{a.title}</h3><p>{a.summary}</p><div className="row" style={{ marginTop: 'auto' }}>{isPro ? <Link href={`/ops/academy/${a.id}`} className="btn btn-sm">Open assessment</Link> : <button className="btn btn-sm" onClick={() => showPaywall(a.title)}>Unlock</button>}<span className="tiny dim">No multiple-choice-only pass.</span></div></div>)}
        <div className="panel assessment-card"><div className="spread"><span className="badge ice">Spaced review</span><span className="mono tiny">12 drills</span></div><h3>Keep the reps.</h3><p>Twelve ten-minute decisions across health, logs, rollback, recovery, scheduling, and networking. Due dates are transparent; no streak guilt.</p><div className="spread" style={{ marginTop: 'auto' }}><span className="tiny dim">{reviewSeen}/12 seen</span><Link href="/ops/academy/review" className="btn btn-sm">Open drill deck <Icon name="arrowRight" size={12} /></Link></div></div>
      </div>

      {!isPro ? <div className="upgrade-strip" style={{ marginTop: 18 }}><div><span className="eyebrow">Free tier</span><b>You’re learning on the free dock: Module 1 and two incidents.</b><span>Pro adds 66 labs, 18 incidents, all capstones, assessments, deploy, logs, and Recovery.</span></div><Link href="/pricing" className="btn btn-primary">See Pro</Link></div> : null}
    </div>
  );
}
