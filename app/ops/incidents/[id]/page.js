import { notFound } from 'next/navigation';
import { getSession, isPro } from '@/lib/auth';
import { INCIDENT_BY_ID, INCIDENT_CATALOG } from '@/lib/content/incidents-catalog';
import { INCIDENTS_CONTENT } from '@/lib/content/incidents';
import IncidentWorkspace from '@/components/incidents/IncidentWorkspace';
import Locked from '@/components/content/Locked';

export function generateStaticParams() {
  return INCIDENT_CATALOG.map((i) => ({ id: i.id }));
}

export default async function IncidentPage({ params }) {
  const { id } = await params;
  const meta = INCIDENT_BY_ID[id];
  if (!meta) notFound();
  const session = await getSession();
  if (!session) notFound();
  if (!meta.free && !isPro(session)) {
    return <Locked title={meta.title} kind="incident" summary={`${meta.summary} This incident and the rest of the 100-hour path are on Operator.`} bullets={['All 20 incident workspaces with evidence, checks, and debriefs', 'The embedded terminal with the incident context preselected', 'Rollback, backup/restore, and multi-region failover scenarios', 'Postmortem drafts and runbook excerpts']} />;
  }
  const content = INCIDENTS_CONTENT[id];
  return <IncidentWorkspace meta={meta} content={content} />;
}
