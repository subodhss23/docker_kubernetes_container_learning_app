import { notFound } from 'next/navigation';
import { CLUSTER_DEFS } from '@/lib/sim/seed';
import ClusterDetail from '@/components/clusters/ClusterDetail';

export function generateStaticParams() {
  return CLUSTER_DEFS.map((c) => ({ id: c.id }));
}

export default async function ClusterPage({ params }) {
  const { id } = await params;
  if (!CLUSTER_DEFS.some((c) => c.id === id)) notFound();
  return <ClusterDetail clusterId={id} />;
}
