import { redirect } from 'next/navigation';
import { getSession, isGoogleConfigured } from '@/lib/auth';
import LoginClient from '@/components/auth/LoginClient';

export const metadata = { title: 'Sign in — STEVEDORE' };

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect('/ops');
  return <LoginClient googleEnabled={isGoogleConfigured()} demoEnabled={!isGoogleConfigured() || process.env.ALLOW_DEMO === 'true'} />;
}
