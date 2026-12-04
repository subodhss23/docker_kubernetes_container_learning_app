import { DEMO_USERS, isGoogleConfigured, setSession } from '@/lib/auth';
import { clientKey, rateLimit, sameOrigin, tooMany } from '@/lib/http';

export async function POST(request) {
  if (!sameOrigin(request)) return Response.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  if (isGoogleConfigured() && process.env.ALLOW_DEMO !== 'true') {
    return Response.json({ error: 'Demo identities are disabled when Google OAuth is configured. Use Google sign-in.' }, { status: 403 });
  }
  const limit = rateLimit(clientKey(request, 'demo-auth'), 20, 60_000);
  if (!limit.ok) return tooMany(limit.reset);
  let body = {};
  try {
    body = await request.json();
  } catch {}
  const identity = DEMO_USERS.find((u) => u.sub === body.identity) || DEMO_USERS[0];
  const session = await setSession(identity, 'free');
  return Response.json({ ok: true, session });
}

export async function GET() {
  return Response.json({ ok: false, error: 'POST required' }, { status: 405 });
}

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}
