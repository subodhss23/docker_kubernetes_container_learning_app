import { cookies } from 'next/headers';
import { appUrl, isGoogleConfigured, setSession } from '@/lib/auth';

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');
  if (error) return Response.redirect(`${appUrl()}/login?error=${encodeURIComponent(error)}`, 302);
  if (!isGoogleConfigured()) return Response.redirect(`${appUrl()}/login?error=google_not_configured`, 302);
  if (!code || !state) return Response.redirect(`${appUrl()}/login?error=missing_code`, 302);

  const jar = await cookies();
  const expectedState = jar.get('sd_oauth_state')?.value;
  const verifier = jar.get('sd_oauth_verifier')?.value;
  if (!expectedState || state !== expectedState || !verifier) {
    return Response.redirect(`${appUrl()}/login?error=state_mismatch`, 302);
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      code,
      code_verifier: verifier,
      grant_type: 'authorization_code',
      redirect_uri: `${appUrl()}/api/auth/google/callback`,
    }),
  });
  if (!tokenRes.ok) return Response.redirect(`${appUrl()}/login?error=token_exchange`, 302);
  const tokens = await tokenRes.json();
  const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { authorization: `Bearer ${tokens.access_token}` },
  });
  if (!profileRes.ok) return Response.redirect(`${appUrl()}/login?error=profile`, 302);
  const profile = await profileRes.json();
  await setSession(
    {
      sub: profile.sub,
      name: profile.name || profile.email,
      email: profile.email,
      picture: profile.picture || null,
      role: 'SRE',
      team: 'Platform',
      color: '#C8F169',
      provider: 'google',
    },
    'free'
  );
  jar.delete('sd_oauth_state');
  jar.delete('sd_oauth_verifier');
  return Response.redirect(`${appUrl()}/ops`, 302);
}

export const dynamic = 'force-dynamic';
