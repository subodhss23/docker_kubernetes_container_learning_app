import { getSession, isPro } from '@/lib/auth';
import Locked from '@/components/content/Locked';
import RecoveryClient from '@/components/recovery/RecoveryClient';

export const metadata = { title: 'Recovery — STEVEDORE' };

export default async function RecoveryPage() {
  const session = await getSession();
  if (!session) return null;
  if (!isPro(session)) {
    return <Locked title="Backup, restore, and disaster recovery" kind="console" summary="Recovery is an Operator feature because the scenarios are the expensive part: etcd snapshots, volume restores, preflight, verification, and DR drills." bullets={['Backup coverage matrix for etcd, PVCs, registry, and config', 'Restore points with checksums and verification', 'Guided restore wizard with preflight and typed confirmation', 'DR drills with RPO/RTO evidence']} />;
  }
  return <RecoveryClient />;
}
