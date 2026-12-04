import { appUrl, getSession } from '@/lib/auth';
import { billingConfigured, priceFor, stripe } from '@/lib/billing';
import { clientKey, rateLimit, sameOrigin, tooMany } from '@/lib/http';

export async function POST(request) {
  if (!sameOrigin(request)) return Response.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  const limit = rateLimit(clientKey(request, 'checkout'), 10, 60_000);
  if (!limit.ok) return tooMany(limit.reset);
  const session = await getSession();
  if (!session) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  let body = {};
  try {
    body = await request.json();
  } catch {}
  const plan = body.plan === 'team' ? 'team' : 'pro';
  const interval = body.interval === 'year' ? 'year' : 'month';
  if (!billingConfigured()) {
    return Response.json({ demo: true, error: 'Stripe is not configured. Use demo activation.' }, { status: 400 });
  }
  const price = priceFor(plan, interval);
  if (!price) return Response.json({ demo: true, error: 'Stripe price is not configured.' }, { status: 400 });
  try {
    const checkout = await stripe().checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price, quantity: 1 }],
      customer_email: session.email,
      allow_promotion_codes: true,
      success_url: `${appUrl()}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl()}/pricing?checkout=canceled`,
      metadata: { plan, interval, app: 'stevedore', user: session.sub },
      subscription_data: { metadata: { plan, interval, app: 'stevedore', user: session.sub } },
    });
    return Response.json({ url: checkout.url });
  } catch (error) {
    return Response.json({ error: error.message || 'Stripe checkout failed.' }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
