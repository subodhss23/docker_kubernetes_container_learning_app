'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/ui/Icon';

const PLANS = [
  {
    id: 'free',
    name: 'Apprentice',
    price: 0,
    period: 'forever',
    tag: 'Start here',
    desc: 'Enough to learn something real and decide if the dock is for you.',
    features: ['Module 1: 6 labs', '2 incidents', 'Staging cluster', 'Full terminal', 'Read-only prod views', 'Read-only log viewer'],
    cta: 'Start free',
  },
  {
    id: 'pro',
    name: 'Operator',
    price: 24,
    yearly: 199,
    period: 'month',
    tag: 'The 100-hour path',
    desc: 'The whole console. The whole curriculum. The incidents that make it stick.',
    features: ['12 modules, 72 labs', 'All 20 incidents', '3 capstones + 2 assessments', 'All clusters + deploy/rollback', 'Full logs, traces, SLOs', 'Recovery + DR drills', 'Progress export'],
    cta: 'Go Pro',
    featured: true,
  },
  {
    id: 'team',
    name: 'Platform Team',
    price: 99,
    period: 'month',
    tag: '5 seats',
    desc: 'For the team that shares a pager. Shared billing, one invoice, five operators.',
    features: ['Everything in Pro', '5 seats', 'Shared billing', 'Onboarding call', 'Team progress (follow-up)'],
    cta: 'Start a team',
  },
];

export default function PricingClient({ session, stripeConfigured }) {
  const router = useRouter();
  const [yearly, setYearly] = useState(false);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState('');

  async function choose(planId) {
    if (!session) {
      router.push('/login?next=/pricing');
      return;
    }
    if (planId === 'free') {
      router.push('/ops/academy');
      return;
    }
    setBusy(planId);
    setMessage('');
    if (!stripeConfigured) {
      try {
        const res = await fetch('/api/billing/demo-upgrade', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ plan: planId }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Demo activation failed.');
        setMessage(data.note || 'Demo plan activated. No payment was taken.');
        router.refresh();
        setTimeout(() => router.push('/ops'), 900);
      } catch (e) {
        setMessage(e.message);
      } finally {
        setBusy(null);
      }
      return;
    }
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ plan: planId, interval: yearly ? 'year' : 'month' }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      throw new Error(data.error || 'Checkout could not start.');
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div id="plans">
      <div className="pricing-toggle-row">
        <div className="btn-group" role="group" aria-label="Billing interval">
          <button className="btn" data-active={!yearly} onClick={() => setYearly(false)}>Monthly</button>
          <button className="btn" data-active={yearly} onClick={() => setYearly(true)}>Yearly <span className="badge lime" style={{ marginLeft: 6 }}>save 31%</span></button>
        </div>
        <span className="tiny dim">{session ? `Signed in as ${session.email}` : 'No card required for the free plan'}</span>
      </div>
      {message ? <div className="callout warn" style={{ marginBottom: 14 }}>{message}</div> : null}
      <div className="pricing-grid">
        {PLANS.map((p) => {
          const price = p.id === 'pro' && yearly ? p.yearly : p.price;
          const period = p.id === 'pro' && yearly ? 'year' : p.period;
          return (
            <div className={`pricing-card ${p.featured ? 'featured' : ''}`} key={p.id}>
              <div className="pricing-card-top">
                <span className={`badge ${p.featured ? 'lime' : 'ghost'}`}>{p.tag}</span>
                <h3>{p.name}</h3>
                <p>{p.desc}</p>
              </div>
              <div className="pricing-price">
                {price === 0 ? <b>Free</b> : <><b>${price}</b><span>/{period}</span></>}
                {p.id === 'pro' && yearly ? <em>$199 billed yearly</em> : null}
              </div>
              <ul className="dot-list pricing-features">
                {p.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
              <button className={`btn ${p.featured ? 'btn-primary' : ''}`} style={{ width: '100%', marginTop: 'auto' }} onClick={() => choose(p.id)} disabled={Boolean(busy) || (session?.plan === p.id)}>
                {session?.plan === p.id ? 'Current plan' : busy === p.id ? 'Working…' : session ? p.cta : 'Start free'}
                {p.id !== 'free' && session?.plan !== p.id ? <Icon name="arrowRight" size={14} /> : null}
              </button>
            </div>
          );
        })}
      </div>
      <div className="pricing-note">
        <Icon name="shield" size={15} />
        <span>{stripeConfigured ? 'Stripe Checkout is configured. Cancel anytime from Settings.' : 'Stripe is not configured in this environment. “Go Pro” activates a signed demo entitlement; no card form is shown.'} Team seat management is a production follow-up; do not buy five seats expecting an admin console yet.</span>
      </div>
    </div>
  );
}
