'use client';

import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import { INCIDENT_BY_ID } from '@/lib/content/incidents-catalog';
import Icon from '@/components/ui/Icon';

export default function PostmortemsPage() {
  const { progress, state } = useSim();
  const postmortems = Object.entries(progress.postmortems || {});
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">Learning loop / write it down</span>
          <h1>Postmortems</h1>
          <div className="sub">The incident is only half the job. These drafts live in your browser until you export them. A postmortem without an owned action is a diary entry.</div>
        </div>
        <div className="head-actions"><Link href="/ops/incidents" className="btn">Incident queue <Icon name="arrowRight" size={13} /></Link></div>
      </div>
      {postmortems.length ? (
        <div className="panel">
          <div className="panel-head"><div className="panel-title"><h3>Drafts & published</h3><span className="unit">{postmortems.length}</span></div></div>
          <div className="postmortem-list">{postmortems.map(([id, draft]) => {
            const meta = INCIDENT_BY_ID[id];
            const live = state.incidents.find((i) => i.id === id);
            const actions = draft.actions || [];
            const done = actions.filter((a) => a.status === 'Done').length;
            return (
              <Link href={`/ops/incidents/${id}/postmortem`} className="postmortem-row" key={id}>
                <span className={`sev sev-${meta?.severity || 3}`}>SEV{meta?.severity || 3}</span>
                <div><b>{draft.title || meta?.title || id}</b><span>{meta?.clusterId} / {meta?.namespace} · {live?.status || 'unknown'} · updated {new Date(draft.updatedAt || draft.at || Date.now()).toLocaleDateString('en-GB')}</span></div>
                <span className="mono tiny">{done}/{actions.length} actions</span>
                <Icon name="arrowRight" size={14} />
              </Link>
            );
          })}</div>
        </div>
      ) : (
        <div className="panel empty"><Icon name="edit" className="empty-icon" /><h3>No postmortems yet</h3><p>Resolve an incident, then open its workspace and write the debrief. The first one is usually the hardest and the most useful.</p><Link href="/ops/incidents" className="btn btn-primary">Open the incident queue</Link></div>
      )}
    </div>
  );
}
