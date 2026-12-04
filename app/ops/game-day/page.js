import { getSession, isPro } from '@/lib/auth';
import Locked from '@/components/content/Locked';
import GameDayClient from '@/components/game-day/GameDayClient';

export const metadata = { title: 'Game Day — STEVEDORE' };

export default async function GameDayPage() {
  const session = await getSession();
  if (!session) return null;
  if (!isPro(session)) {
    return <Locked title="Game Day / chaos experiments" kind="game day" summary="Run controlled failure experiments against the simulated platform, with a blast-radius preview and the incident queue ready. Part of the Operator path." bullets={['Kill a pod, drain a node, or ship a known-bad image on purpose', 'Blast-radius preview before you pull the trigger', 'Every experiment writes an event, audit entry, and visible state change', 'The fastest way to practice the first five minutes of an incident']} />;
  }
  return <GameDayClient />;
}
