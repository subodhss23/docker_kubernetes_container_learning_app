import { requireSession } from '@/lib/auth';
import BillingSuccess from '@/components/billing/BillingSuccess';

export const metadata = { title: 'Billing — STEVEDORE' };

export default async function BillingSuccessPage({ searchParams }) {
  await requireSession();
  const params = await searchParams;
  return <BillingSuccess sessionId={params?.session_id || ''} />;
}
