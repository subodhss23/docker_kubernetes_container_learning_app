import { notFound } from 'next/navigation';
import { getSession, isPro } from '@/lib/auth';
import { INCIDENT_BY_ID } from '@/lib/content/incidents-catalog';
import { INCIDENTS_CONTENT } from '@/lib/content/incidents';
import Locked from '@/components/content/Locked';
import PostmortemEditor from '@/components/incidents/PostmortemEditor';

export const metadata = { title: 'Postmortem — STEVEDORE' };

export default async function PostmortemPage({ params }) {
  const { id } = await params;
  const meta = INCIDENT_BY_ID[id];
  if (!meta) notFound();
  const session = await getSession();
  if (!session) notFound();
  if (!meta.free && !isPro(session)) {
    return <Locked title={`Postmortem: ${meta.title}`} kind="postmortem" summary={`${meta.summary} The postmortem/action-item workspace is part of Operator.`} bullets={['Structured postmortem with timeline and impact', 'Action items with owner, due date, and status', 'Markdown export for the team channel', 'Local autosave and incident evidence links']} />;
  }
  return <PostmortemEditor meta={meta} content={INCIDENTS_CONTENT[id]} />;
}
