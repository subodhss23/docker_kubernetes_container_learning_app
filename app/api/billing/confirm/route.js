import { getSession, updatePlan } from '@/lib/auth';
import { stripe } from '@/lib/billing';
import { sameOrigin } from '@/lib/http';

export async function GET(request) {
  if (!sameOrigin(request)) return Response.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  const session = await getSession();
  if (!session) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const id = new URL(request.url).searchParams.get('session_id');
  if (!id) return Response.json({ error: 'Missing checkout session.' }, { status: 400 });
  if (!process.env.STRIPE_SECRET_KEY) {
    return Response.json({ demo: true, error: 'Stripe is not configured.' }, { status: 400 });
  }
  try {
    const checkout = await stripe().checkout.sessions.retrieve(id);
    const paid = checkout.status === 'complete' && checkout.payment_status !== 'unpaid';
    if (!paid) return Response.json({ error: 'Checkout is not complete yet.' }, { status: 409 });
    const plan = checkout.metadata?.plan === 'team' ? 'team' : 'pro';
    await updatePlan(plan);
    return Response.json({ ok: true, plan, email: checkout.customer_details?.email || session.email });
  } catch (error) {
    return Response.json({ error: error.message || 'Could not verify checkout.' }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
