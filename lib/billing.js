import 'server-only';
import Stripe from 'stripe';

export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

export function priceFor(plan, interval) {
  if (plan === 'team') return process.env.STRIPE_PRICE_TEAM_MONTHLY || null;
  if (plan === 'pro' && interval === 'year') return process.env.STRIPE_PRICE_PRO_YEARLY || null;
  if (plan === 'pro') return process.env.STRIPE_PRICE_PRO_MONTHLY || null;
  return null;
}

export function billingConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}
