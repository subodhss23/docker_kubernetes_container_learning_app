import { requireSession } from '@/lib/auth';
import { SimProvider } from '@/components/sim/SimProvider';
import OpsShell from '@/components/shell/OpsShell';

export const metadata = {
  title: 'Command Center — STEVEDORE',
};

export default async function OpsLayout({ children }) {
  const session = await requireSession();
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  return (
    <SimProvider session={session}>
      <OpsShell session={session} stripeConfigured={stripeConfigured}>
        {children}
      </OpsShell>
    </SimProvider>
  );
}
