import { getSession, isPro } from '@/lib/auth';
import { DRILLS } from '@/lib/content/drills';
import Locked from '@/components/content/Locked';
import ReviewDeck from '@/components/academy/ReviewDeck';

export const metadata = { title: 'Drill deck — STEVEDORE' };

export default async function ReviewPage() {
  const session = await getSession();
  if (!session) return null;
  if (!isPro(session)) {
    return <Locked title="Spaced-review drill deck" kind="review" summary="Twelve ten-minute drills that keep the rollback, backup, log, and health reps warm. Part of the Operator path." bullets={['12 scenario drills across health, logs, rollback, recovery, scheduling, and networking', 'Due queue with transparent 2-day spacing after a correct answer', 'Explanations that name the trap, not just the answer', 'The fastest way to keep the 100-hour path from evaporating']} />;
  }
  return <ReviewDeck drills={DRILLS} />;
}
