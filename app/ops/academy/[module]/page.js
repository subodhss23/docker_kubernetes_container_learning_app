import { notFound } from 'next/navigation';
import { getSession, isPro } from '@/lib/auth';
import { MODULE_BY_ID, EXTRA_BY_ID } from '@/lib/content/catalog';
import ModuleOverview from '@/components/academy/ModuleOverview';
import ExtraWorkspace from '@/components/academy/ExtraWorkspace';
import Locked from '@/components/content/Locked';

export default async function AcademyModulePage({ params }) {
  const { module: id } = await params;
  const session = await getSession();
  if (!session) notFound();
  const mod = MODULE_BY_ID[id];
  if (mod) {
    if (!mod.free && !isPro(session)) {
      return <Locked title={`Module ${mod.number}: ${mod.title}`} kind="module" summary={mod.promise} bullets={mod.lessons.map((l) => `${l.number}. ${l.title}`)} />;
    }
    return <ModuleOverview module={mod} />;
  }
  const extra = EXTRA_BY_ID[id];
  if (!extra) notFound();
  if (!isPro(session)) {
    return <Locked title={extra.title} kind={extra.type} summary={extra.summary} bullets={['The full capstone/assessment workspace', 'Checklist, evidence, and debrief', 'All required clusters and actions']} />;
  }
  return <ExtraWorkspace item={extra} />;
}
