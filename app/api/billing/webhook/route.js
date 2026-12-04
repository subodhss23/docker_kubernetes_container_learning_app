import { stripe } from '@/lib/billing';

export async function POST(request) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return Response.json({ received: true, persisted: false, note: 'Stripe webhook not configured.' });
  }
  const sig = request.headers.get('stripe-signature');
  const payload = await request.text();
  let event;
  try {
    event = stripe().webhooks.constructEvent(payload, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    return Response.json({ error: `Webhook signature failed: ${error.message}` }, { status: 400 });
  }
  // No database in this build. In production this handler writes to
  // stripe_events (idempotency key), subscriptions, and entitlements.
  console.log('[stripe] event', event.type, event.id);
  return Response.json({ received: true, persisted: false });
}

export const dynamic = 'force-dynamic';
