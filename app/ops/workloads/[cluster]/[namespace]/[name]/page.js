import { notFound } from 'next/navigation';
import WorkloadDetail from '@/components/workloads/WorkloadDetail';

export default async function WorkloadPage({ params }) {
  const { cluster, namespace, name } = await params;
  if (!cluster || !namespace || !name) notFound();
  return <WorkloadDetail clusterId={cluster} namespace={namespace} name={name} />;
}
