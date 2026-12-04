import { getSession, updatePlan } from '@/lib/auth';
import { clientKey, rateLimit, sameOrigin, tooMany } from '@/lib/http';

export async function POST(request) {
  if (!sameOrigin(request)) return Response.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  if (process.env.STRIPE_SECRET_KEY && process.env.ALLOW_DEMO_BILLING !== 'true') {
    return Response.json({ error: 'Demo activation is disabled when Stripe is configured. Use Checkout.' }, { status: 403 });
  }
  const limit = rateLimit(clientKey(request, 'demo-billing'), 10, 60_000);
  if (!limit.ok) return tooMany(limit.reset);
  const session = await getSession();
  if (!session) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  let body = {};
  try {
    body = await request.json();
  } catch {}
  const plan = body.plan === 'team' ? 'team' : 'pro';
  const updated = await updatePlan(plan);
  return Response.json({
    ok: true,
    plan,
    demo: true,
    session: updated,
    note: 'Demo activation. No payment was taken. Configure Stripe for real checkout.',
  });
}

export const dynamic = 'force-dynamic';
