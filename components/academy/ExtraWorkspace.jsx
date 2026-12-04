'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';

const TASKS = {
  'cap-1': [
    ['Build the service image and push it by digest', '/ops/registry'],
    ['Deploy to staging and wire health checks', '/ops/workloads'],
    ['Read the logs and prove the app serves a request', '/ops/observability?view=logs'],
    ['Roll back one revision on purpose', '/ops/deploy'],
    ['Verify the rollback with pods, health, and logs', '/ops/workloads'],
  ],
  'cap-2': [
    ['Run a canary across three production regions', '/ops/deploy'],
    ['Hit the bad image and pause the rollout', '/ops/deploy'],
    ['Abort and roll back with a blast radius', '/ops/deploy'],
    ['Open the resulting incident and write the postmortem', '/ops/incidents'],
    ['Review the SLO damage', '/ops/observability?view=slo'],
  ],
  'cap-3': [
    ['Restore a namespace from a PVC snapshot', '/ops/recovery'],
    ['Recover the control plane from an etcd snapshot', '/ops/recovery'],
    ['Fail over traffic away from the degraded region', '/ops/incidents/inc-20'],
    ['Prove RPO/RTO with the drill result', '/ops/recovery'],
    ['Write the recovery timeline', '/ops/recovery'],
  ],
  'exam-1': [
    ['Build and inspect an image without guessing the base', '/ops/registry'],
    ['Run a container and prove it is a host process', '/ops/terminal'],
    ['Debug a container that exits immediately', '/ops/workloads'],
    ['Find the previous-container reason', '/ops/observability?view=logs'],
    ['Make one health check pass with evidence', '/ops/workloads'],
  ],
  'exam-2': [
    ['Resolve a Pending pod with capacity evidence', '/ops/clusters'],
    ['Roll back a stuck rollout and verify it', '/ops/deploy'],
    ['Query logs for an error fingerprint', '/ops/observability?view=logs'],
    ['Restore one namespace and verify integrity', '/ops/recovery'],
    ['Explain the RPO/RTO you achieved', '/ops/recovery'],
  ],
};

export default function ExtraWorkspace({ item }) {
  const sim = useSim();
  const tasks = TASKS[item.id] || [];
  const [checked, setChecked] = useState({});
  const [done, setDone] = useState(Boolean(sim.progress[item.type === 'capstone' ? 'capstones' : 'assessments']?.[item.id]));
  const all = tasks.every((_, i) => checked[i]);

  function complete() {
    sim.completeExtra(item.id, item.type, item.type === 'capstone' ? 250 : 400);
    setDone(true);
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link href="/ops/academy" className="back-link"><Icon name="arrowRight" size={12} style={{ transform: 'rotate(180deg)' }} /> Academy</Link>
          <div className="row" style={{ marginTop: 8 }}><span className={`badge ${item.type === 'capstone' ? 'ice' : 'amber'}`}>{item.type}</span><span className="tag">{item.minutes} min</span></div>
          <h1>{item.title}</h1>
          <div className="sub">{item.subtitle}</div>
        </div>
        <div className="head-actions"><span className="mono tiny">{tasks.filter((_, i) => checked[i]).length}/{tasks.length} evidence steps</span></div>
      </div>
      <div className="panel" style={{ marginBottom: 16 }}>
        <div className="panel-body"><p className="incident-lede">{item.summary}</p><div className="row" style={{ gap: 5 }}>{item.skills.map((s) => <span className="tag" key={s}>{s}</span>)}</div></div>
      </div>
      <div className="grid grid-12">
        <section className="panel col-8">
          <div className="panel-head"><div className="panel-title"><h3>Evidence checklist</h3><span className="unit">do the work, then tick it</span></div></div>
          <div className="panel-body stack">
            {tasks.map(([text, href], i) => <div className={`extra-task ${checked[i] ? 'done' : ''}`} key={text}><button className={`check-mark ${checked[i] ? 'pass' : 'fail'}`} onClick={() => setChecked((c) => ({ ...c, [i]: !c[i] }))} aria-label={`Mark ${text}`}>{checked[i] ? <Icon name="check" size={12} /> : null}</button><div><b>{text}</b><Link href={href} className="mono tiny link">Open the surface <Icon name="arrowRight" size={10} /></Link></div></div>)}
          </div>
        </section>
        <aside className="panel col-4">
          <div className="panel-head"><div className="panel-title"><h3>Submit</h3></div></div>
          <div className="panel-body">
            <p className="small muted">This build uses a self-attested evidence checklist for the capstone. The production version grades the artifact against the simulation state and a written debrief.</p>
            <div className="divider" />
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={complete} disabled={!all || done}>{done ? 'Already complete' : all ? 'Complete and log XP' : `Tick all ${tasks.length} evidence steps`}</button>
            {done ? <Link href="/ops/academy" className="btn btn-ghost" style={{ width: '100%', marginTop: 8 }}>Back to Academy</Link> : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
