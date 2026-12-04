import { getSession, isPro } from '@/lib/auth';
import Locked from '@/components/content/Locked';
import DeployClient from '@/components/deploy/DeployClient';

export const metadata = { title: 'Deploy — STEVEDORE' };

export default async function DeployPage() {
  const session = await getSession();
  if (!session) return null;
  if (!isPro(session)) {
    return <Locked title="Deploy, canary, and rollback" kind="console" summary="The multi-region release console is an Operator feature. You get the whole revision model, a real pod replacement, and a rollback you have to verify." bullets={['Multi-region rolling, canary, and blue-green rollouts', 'Preflight checks, blast radius preview, pause/abort', 'Revision history, manifest diff, and verified rollback', 'Change-freeze awareness and an audit trail']} />;
  }
  return <DeployClient />;
}
