'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';

function isDue(review, now = Date.now()) {
  if (!review) return true;
  if (!review.correct) return true;
  return now - new Date(review.at).getTime() > 2 * 24 * 60 * 60 * 1000;
}

export default function ReviewDeck({ drills }) {
  const sim = useSim();
  const { progress, recordReview } = sim;
  const [mode, setMode] = useState('due');
  const [queue, setQueue] = useState(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const reviews = progress.reviews || {};
  const due = useMemo(() => drills.filter((d) => isDue(reviews[d.id])), [drills, reviews]);
  const dueCount = due.length;
  const practiced = Object.keys(reviews).length;
  const correct = Object.values(reviews).filter((r) => r.correct).length;

  function start(nextMode = 'due') {
    const pool = nextMode === 'due' ? (due.length ? due : drills) : drills;
    const ordered = [...pool].sort((a, b) => (reviews[a.id]?.at || '').localeCompare(reviews[b.id]?.at || ''));
    setMode(nextMode);
    setQueue(ordered.slice(0, 4).map((d) => d.id));
    setIndex(0);
    setAnswer(null);
    setSubmitted(false);
    setScore(0);
  }

  function submit() {
    if (answer === null) return;
    const drill = drills.find((d) => d.id === queue[index]);
    const ok = answer === drill.answer;
    setSubmitted(true);
    if (ok) setScore((s) => s + 1);
    recordReview(drill.id, ok);
  }

  function next() {
    if (index + 1 >= queue.length) {
      setQueue(null);
      return;
    }
    setIndex((i) => i + 1);
    setAnswer(null);
    setSubmitted(false);
  }

  const current = queue ? drills.find((d) => d.id === queue[index]) : null;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link href="/ops/academy" className="back-link"><Icon name="arrowRight" size={12} style={{ transform: 'rotate(180deg)' }} /> Academy</Link>
          <span className="eyebrow" style={{ marginTop: 12 }}>Spaced review / 10-minute reps</span>
          <h1>Drill deck</h1>
          <div className="sub">Twelve scenarios pulled from the modules you have seen. No streak guilt, no 47-day chain to protect. Just the reps that keep the decisions sharp.</div>
        </div>
        <div className="head-actions">
          <div className="stat-inline"><b>{dueCount}</b><span>due</span></div>
          <div className="stat-inline"><b>{practiced}/{drills.length}</b><span>seen</span></div>
          <div className="stat-inline"><b>{correct}</b><span>correct</span></div>
        </div>
      </div>

      {!queue ? (
        <div className="review-intro">
          <section className="panel review-hero">
            <span className="eyebrow">Due first · then whatever is stale</span>
            <h2>{dueCount ? `${dueCount} drill${dueCount === 1 ? '' : 's'} due.` : 'Nothing due. Practice anyway.'}</h2>
            <p>{dueCount ? 'Each session is four cards. A correct answer spaces the next rep by two days; a miss brings it back immediately.' : 'You are ahead of the schedule. A four-card practice set is still a good warm-up before an incident.'}</p>
            <div className="row" style={{ marginTop: 16 }}>
              <button className="btn btn-primary" onClick={() => start('due')}>Start {dueCount ? 'due drills' : 'practice set'} <Icon name="arrowRight" size={14} /></button>
              <button className="btn" onClick={() => start('all')}>Practice all 12</button>
            </div>
          </section>
          <aside className="panel review-side">
            <div className="panel-head"><div className="panel-title"><h3>Deck state</h3></div><span className="badge ghost">local</span></div>
            <div className="panel-body">
              <div className="posture-line"><span>due now</span><b>{dueCount}</b></div>
              <div className="posture-line"><span>correct</span><b>{correct}</b></div>
              <div className="posture-line"><span>XP earned</span><b>{correct * 10}</b></div>
              <div className="callout" style={{ marginTop: 12 }}>A drill is a decision, not a definition. If the answer feels obvious, ask why the trap works.</div>
            </div>
          </aside>
        </div>
      ) : (
        <div className="review-session">
          <div className="review-progress"><span style={{ width: `${((index + (submitted ? 1 : 0)) / queue.length) * 100}%` }} /></div>
          <section className="panel review-card">
            <div className="panel-head"><div className="panel-title"><h3>Drill {index + 1} / {queue.length}</h3><span className="unit">{current.skill}</span></div><button className="btn btn-sm btn-ghost" onClick={() => setQueue(null)}>End session</button></div>
            <div className="panel-body">
              <span className="badge ghost">{current.title}</span>
              <p className="review-scenario">{current.scenario}</p>
              <h2 className="review-question">{current.question}</h2>
              <div className="quiz-options">{current.options.map((option, i) => <button key={option} className={`quiz-option ${answer === i ? 'selected' : ''} ${submitted && i === current.answer ? 'correct' : ''}`} onClick={() => !submitted && setAnswer(i)}><span className="quiz-key">{String.fromCharCode(65 + i)}</span><span>{option}</span>{submitted && i === current.answer ? <Icon name="check" size={14} /> : null}</button>)}</div>
              {!submitted ? <button className="btn btn-primary" style={{ marginTop: 14 }} disabled={answer === null} onClick={submit}>Check answer</button> : <div className="stack" style={{ gap: 10, marginTop: 14 }}><div className={`callout ${answer === current.answer ? '' : 'warn'}`}><b>{answer === current.answer ? 'Correct.' : 'Not quite.'}</b> {current.explanation}</div><button className="btn btn-primary" onClick={next}>{index + 1 >= queue.length ? 'Finish session' : 'Next drill'} <Icon name="arrowRight" size={13} /></button></div>}
            </div>
          </section>
        </div>
      )}

      {!queue && (practiced || correct) ? <div className="section-divider"><span>Recent reps</span><span className="line" /></div> : null}
      {!queue && (practiced || correct) ? <div className="review-recent">{drills.filter((d) => reviews[d.id]).slice(-6).reverse().map((d) => <div className="review-recent-row" key={d.id}><span className={`status ${reviews[d.id].correct ? 'healthy' : 'critical'}`}><span className="dot" />{reviews[d.id].correct ? 'correct' : 'review'}</span><b>{d.title}</b><span className="mono tiny dim">{reviews[d.id].at ? new Date(reviews[d.id].at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : ''}</span></div>)}</div> : null}
    </div>
  );
}
