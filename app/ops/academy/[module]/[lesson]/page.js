import { notFound } from 'next/navigation';
import { getSession, isPro } from '@/lib/auth';
import { LESSON_BY_ID, MODULE_BY_ID } from '@/lib/content/catalog';
import { LESSONS_CONTENT } from '@/lib/content/lessons';
import LessonWorkspace from '@/components/academy/LessonWorkspace';
import Locked from '@/components/content/Locked';

export default async function AcademyLessonPage({ params }) {
  const { module: moduleId, lesson: lessonId } = await params;
  const lesson = LESSON_BY_ID[lessonId];
  const mod = MODULE_BY_ID[moduleId];
  if (!lesson || !mod || lesson.moduleId !== moduleId) notFound();
  const session = await getSession();
  if (!session) notFound();
  if (!lesson.free && !isPro(session)) {
    return <Locked title={lesson.title} kind="lab" summary={lesson.summary} bullets={[`Module ${mod.number}: ${mod.title}`, 'The full read, lab, quiz, hints, and debrief', 'All 72 labs and the incident path']} />;
  }
  const content = LESSONS_CONTENT[lesson.id];
  return <LessonWorkspace lesson={lesson} module={mod} content={content} />;
}
