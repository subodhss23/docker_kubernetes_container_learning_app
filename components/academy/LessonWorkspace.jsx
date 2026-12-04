'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import Terminal from '@/components/terminal/Terminal';

const TABS = ['Read', 'Lab', 'Quiz'];

export default function LessonWorkspace({ lesson, module, content }) {
  const sim = useSim();
  const { state, progress, check, completeLesson } = sim;
  const [tab, setTab] = useState('Read');
  const [hints, setHints] = useState(0);
  const [answer, setAnswer] = useState(progress.quizzes?.[lesson.id]?.answer ?? null);
  const [submitted, setSubmitted] = useState(Boolean(progress.quizzes?.[lesson.id]));
  const [done, setDone] = useState(Boolean(progress.lessons?.[lesson.id]));
  const checks = content?.lab?.checks ? check(content.lab.checks) : [];
  const allPass = checks.length > 0 && checks.every((c) => c.passed);
  const quizCorrect = answer !== null && answer === content?.quiz?.answer;
  const canComplete = allPass && quizCorrect && !done;
  const nextLesson = module.lessons[module.lessons.findIndex((l) => l.id === lesson.id) + 1];
  const context = content?.lab?.context || { clusterId: state.activeClusterId, namespace: 'default' };

  const progressPct = useMemo(() => {
    let n = 0;
    if (allPass) n += 50;
    if (quizCorrect) n += 50;
    return n;
  }, [allPass, quizCorrect]);

  function submitQuiz() {
    if (answer === null) return;
    setSubmitted(true);
    sim.saveQuiz(lesson.id, answer, answer === content?.quiz?.answer);
    sim.track('quiz_answered', { lesson_id: lesson.id, correct: answer === content?.quiz?.answer });
  }

  function complete() {
    if (!canComplete) return;
    completeLesson(lesson.id, 25);
    setDone(true);
  }

  if (!content) {
    return (
      <div className="page">
        <div className="empty"><Icon name="academy" className="empty-icon" /><h3>This lab is being written</h3><p>The curriculum map is here, but the lab body for <span className="mono">{lesson.id}</span> has not been authored yet. That is a content gap, not a product feature.</p><Link href="/ops/academy" className="btn btn-primary">Back to Academy</Link></div>
      </div>
    );
  }

  return (
    <div className="page lesson-page">
      <div className="lesson-head">
        <div>
          <Link href={`/ops/academy/${module.id}`} className="back-link"><Icon name="arrowRight" size={12} style={{ transform: 'rotate(180deg)' }} /> Module {module.number}: {module.title}</Link>
          <div className="row" style={{ marginTop: 8, gap: 7 }}><span className="mono tiny dim">Lesson {lesson.number} / 6</span><span className="tag">{lesson.minutes} min</span>{lesson.free ? <span className="badge lime">free</span> : <span className="badge ghost">pro</span>}</div>
          <h1>{lesson.title}</h1>
          <div className="sub">{lesson.summary}</div>
        </div>
        <div className="lesson-progress">
          <div className="readiness-ring"><span>{done ? 100 : progressPct}%</span></div>
          <span>lab + quiz</span>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Lesson sections">
        {TABS.map((t) => <button key={t} className="tab" data-active={tab === t} onClick={() => setTab(t)} role="tab" aria-selected={tab === t}>{t}{t === 'Lab' && allPass ? ' ✓' : ''}</button>)}
      </div>

      {tab === 'Read' ? (
        <div className="lesson-read">
          <div className="lesson-prose">
            <p className="lesson-lede">{content.read.lede}</p>
            {content.read.body.map((p, i) => <p key={i}>{p}</p>)}
            <div className="lesson-objectives">
              <span className="mono-label">After this, you can</span>
              <ul className="dot-list">{content.read.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
            </div>
            <div className="key-ideas">
              {content.read.keyIdeas.map((k) => <div key={k.title}><span className="tag">{k.title}</span><p>{k.body}</p></div>)}
            </div>
            {content.read.artifact ? (
              <div className="artifact">
                <div className="spread"><span className="mono-label">{content.read.artifact.title}</span><span className="badge ghost">{content.read.artifact.language}</span></div>
                <pre className="code">{content.read.artifact.code}</pre>
                <p>{content.read.artifact.caption}</p>
              </div>
            ) : null}
          </div>
          <aside className="lesson-aside">
            <div className="panel"><div className="panel-head"><div className="panel-title"><h3>Lab checkpoint</h3></div></div><div className="panel-body"><p className="small muted">{content.lab.brief}</p><button className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={() => setTab('Lab')}>Open lab <Icon name="arrowRight" size={12} /></button></div></div>
            <div className="panel"><div className="panel-head"><div className="panel-title"><h3>Debrief</h3></div></div><div className="panel-body"><p className="small muted">{content.lab.debrief}</p></div></div>
          </aside>
        </div>
      ) : null}

      {tab === 'Lab' ? (
        <div className="lesson-lab">
          <div className="lesson-lab-main">
            <section className="panel">
              <div className="panel-head"><div className="panel-title"><h3>Lab</h3><span className="unit">{context.clusterId} / {context.namespace}</span></div><span className={`badge ${allPass ? 'lime' : 'ghost'}`}>{allPass ? 'passed' : 'in progress'}</span></div>
              <div className="panel-body">
                <p className="incident-lede" style={{ fontSize: 16 }}>{content.lab.brief}</p>
                <div className="lab-steps">{content.lab.steps.map((s, i) => <div className="lab-step" key={i}><span className="lesson-num mono">{i + 1}</span><div><p>{s.text}</p>{s.command ? <div className="command-row"><code>{s.command}</code><button className="copy-btn" onClick={() => navigator.clipboard?.writeText(s.command)} aria-label="Copy command"><Icon name="copy" size={12} /></button></div> : null}</div></div>)}</div>
              </div>
            </section>
            <section className="panel">
              <div className="panel-head"><div className="panel-title"><h3>Checks</h3><span className="unit">{checks.filter((c) => c.passed).length}/{checks.length}</span></div><button className="btn btn-sm" onClick={() => sim.apply({ type: 'TICK' })}>Re-check</button></div>
              <div className="panel-body stack" style={{ gap: 8 }}>{checks.map((c) => <div className={`check-row ${c.passed ? 'pass' : 'fail'}`} key={c.id}><span className={`check-mark ${c.passed ? 'pass' : 'fail'}`}>{c.passed ? <Icon name="check" size={12} /> : <Icon name="x" size={12} />}</span><div><b>{c.label}</b><span>{c.detail}</span></div></div>)}</div>
            </section>
            <section className="panel">
              <div className="panel-head"><div className="panel-title"><h3>Hints</h3><span className="unit">nudge → strategy → concrete</span></div><button className="btn btn-sm" onClick={() => setHints((h) => Math.min(content.lab.hints.length, h + 1))} disabled={hints >= content.lab.hints.length}>Reveal next</button></div>
              <div className="panel-body stack">{hints === 0 ? <span className="muted small">Try the steps before revealing. The hints do not replace the lab.</span> : content.lab.hints.slice(0, hints).map((h, i) => <div className="hint" key={i}><span className="tag">hint {i + 1}</span><p>{h}</p></div>)}</div>
            </section>
            {allPass ? <div className="panel"><div className="panel-head"><div className="panel-title"><h3>Solution</h3><span className="badge lime">earned</span></div></div><div className="panel-body stack">{content.lab.solution.map((c, i) => <div className="command-row" key={i}><code>{c}</code><button className="copy-btn" onClick={() => navigator.clipboard?.writeText(c)} aria-label="Copy solution command"><Icon name="copy" size={12} /></button></div>)}</div></div> : null}
          </div>
          <div className="lesson-lab-rail">
            <section className="panel terminal-panel"><div className="panel-head"><div className="panel-title"><h3>Lab terminal</h3><span className="unit">{context.clusterId} / {context.namespace}</span></div></div><div className="panel-body" style={{ padding: 0 }}><Terminal initialContext={context} compact height="380px" /></div></section>
            <div className="panel"><div className="panel-head"><div className="panel-title"><h3>Debrief</h3></div></div><div className="panel-body"><p className="small muted">{content.lab.debrief}</p></div></div>
          </div>
        </div>
      ) : null}

      {tab === 'Quiz' ? (
        <div className="lesson-quiz">
          <section className="panel">
            <div className="panel-head"><div className="panel-title"><h3>Knowledge check</h3><span className="unit">one scenario</span></div>{submitted ? <span className={`badge ${quizCorrect ? 'lime' : 'coral'}`}>{quizCorrect ? 'correct' : 'try again'}</span> : null}</div>
            <div className="panel-body">
              <p className="incident-lede" style={{ fontSize: 17 }}>{content.quiz.question}</p>
              <div className="quiz-options">{content.quiz.options.map((o, i) => <button key={i} className={`quiz-option ${answer === i ? 'selected' : ''} ${submitted && i === content.quiz.answer ? 'correct' : ''}`} onClick={() => { if (!submitted) setAnswer(i); }}><span className="quiz-key">{String.fromCharCode(65 + i)}</span><span>{o}</span>{submitted && i === content.quiz.answer ? <Icon name="check" size={14} /> : null}</button>)}</div>
              {!submitted ? <button className="btn btn-primary" onClick={submitQuiz} disabled={answer === null} style={{ marginTop: 14 }}>Submit answer</button> : <div className={`callout ${quizCorrect ? '' : 'warn'}`} style={{ marginTop: 14 }}><b>{quizCorrect ? 'Correct.' : 'Not quite.'}</b> {content.quiz.explanation}{!quizCorrect ? <button className="btn btn-sm" style={{ marginLeft: 10 }} onClick={() => { setSubmitted(false); setAnswer(null); }}>Try again</button> : null}</div>}
            </div>
          </section>
          <section className="panel" style={{ marginTop: 14 }}>
            <div className="panel-head"><div className="panel-title"><h3>Finish the lesson</h3></div><span className="mono tiny">{allPass ? 'lab passed' : 'lab not passed'} · {quizCorrect ? 'quiz passed' : 'quiz not passed'}</span></div>
            <div className="panel-body">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div><b style={{ fontSize: 13 }}>{done ? 'Already in the log.' : canComplete ? 'Both signals are green. Close it out.' : 'Pass the lab and the quiz to finish.'}</b><p className="tiny dim" style={{ marginTop: 3 }}>Completion is evidence-based. The button does not skip the checks.</p></div>
                {done ? <Link href={nextLesson ? `/ops/academy/${module.id}/${nextLesson.id}` : '/ops/academy'} className="btn btn-primary">{nextLesson ? 'Next lesson' : 'Back to Academy'} <Icon name="arrowRight" size={13} /></Link> : <button className="btn btn-primary" onClick={complete} disabled={!canComplete}>Complete lesson <Icon name="check" size={13} /></button>}
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
