'use client';

import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';

export default function ModuleOverview({ module }) {
  const { progress } = useSim();
  const completed = progress.lessons || {};
  const done = module.lessons.filter((l) => completed[l.id]).length;
  const next = module.lessons.find((l) => !completed[l.id]) || module.lessons[0];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link href="/ops/academy" className="back-link"><Icon name="arrowRight" size={12} style={{ transform: 'rotate(180deg)' }} /> Academy</Link>
          <div className="row" style={{ marginTop: 9 }}><span className="eyebrow" style={{ margin: 0 }}>Module {String(module.number).padStart(2, '0')}</span>{module.free ? <span className="badge lime">free</span> : <span className="badge ghost">pro</span>}</div>
          <h1>{module.title}</h1>
          <div className="sub">{module.subtitle}</div>
        </div>
        <div className="head-actions">
          <div className="stat-inline"><b>{done}/6</b><span>labs</span></div>
          <Link href={`/ops/academy/${module.id}/${next.id}`} className="btn btn-primary">Continue <Icon name="arrowRight" size={14} /></Link>
        </div>
      </div>
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-body">
          <p className="incident-lede" style={{ marginBottom: 10 }}>{module.promise}</p>
          <div className="row" style={{ gap: 5 }}>{module.skills.map((s) => <span className="tag" key={s}>{s}</span>)}<span className="tag">{module.minutes} min</span></div>
          <div className="meter" style={{ marginTop: 14 }}><i style={{ width: `${(done / 6) * 100}%` }} /></div>
        </div>
      </div>
      <div className="lesson-list">
        {module.lessons.map((l) => {
          const isDone = Boolean(completed[l.id]);
          return (
            <Link href={`/ops/academy/${module.id}/${l.id}`} className={`lesson-row ${isDone ? 'done' : ''}`} key={l.id}>
              <span className="lesson-num mono">{String(l.number).padStart(2, '0')}</span>
              <div className="lesson-main"><b>{l.title}</b><span>{l.summary}</span></div>
              <span className="lesson-time mono">{l.minutes}m</span>
              <span className={`badge ${isDone ? 'lime' : 'ghost'}`}>{isDone ? 'passed' : 'lab'}</span>
              <Icon name="arrowRight" size={14} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
