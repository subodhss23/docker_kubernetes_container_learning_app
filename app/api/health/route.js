export async function GET() {
  return Response.json({
    ok: true,
    app: 'stevedore',
    mode: process.env.STRIPE_SECRET_KEY ? 'stripe-configured' : 'demo',
    time: new Date().toISOString(),
  });
}

export const dynamic = 'force-dynamic';
