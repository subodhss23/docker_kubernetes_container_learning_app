import SettingsClient from '@/components/settings/SettingsClient';

export const metadata = { title: 'Settings — STEVEDORE' };

export default function SettingsPage() {
  return <SettingsClient stripeConfigured={Boolean(process.env.STRIPE_SECRET_KEY)} />;
}
