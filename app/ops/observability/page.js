import { Suspense } from 'react';
import ObservabilityClient from '@/components/observability/ObservabilityClient';

export const metadata = { title: 'Observability — STEVEDORE' };

export default function ObservabilityPage() {
  return (
    <Suspense fallback={<div className="page"><div className="panel skeleton" style={{ height: 400 }} /></div>}>
      <ObservabilityClient />
    </Suspense>
  );
}
