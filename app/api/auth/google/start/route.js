import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { appUrl, isGoogleConfigured } from '@/lib/auth';

export async function GET() {
  if (!isGoogleConfigured()) {
    return Response.redirect(`${appUrl()}/login?error=google_not_configured`, 302);
  }
  const state = crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const jar = await cookies();
  jar.set('sd_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') || process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: 600,
  });
  jar.set('sd_oauth_verifier', verifier, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') || process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: 600,
  });
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${appUrl()}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`, 302);
}

export const dynamic = 'force-dynamic';
