import Link from 'next/link';
import { getSession } from '@/lib/auth';
import Icon from '@/components/ui/Icon';
import PricingClient from '@/components/billing/PricingClient';

export const metadata = { title: 'Pricing — STEVEDORE' };

export default async function PricingPage() {
  const session = await getSession();
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  return (
    <div className="pricing-page">
      <header className="landing-nav">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>STEVEDORE<small>CONTAINER OPS SIM</small></span>
        </Link>
        <nav className="landing-links" aria-label="Pricing navigation">
          <Link href="/">Home</Link>
          <a href="#plans">Plans</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="landing-nav-actions">
          {session ? <Link href="/ops" className="btn btn-primary">Open console <Icon name="arrowRight" size={14} /></Link> : <><Link href="/login" className="btn btn-ghost">Sign in</Link><Link href="/login" className="btn btn-primary">Start free</Link></>}
        </div>
      </header>

      <main className="pricing-main">
        <div className="pricing-head">
          <span className="eyebrow">Pricing</span>
          <h1>Pay for the reps, not the videos.</h1>
          <p>Module 1 and two incidents are free forever. Pro opens the other 66 labs, 18 incidents, the deploy console, the log explorer, and Recovery. No countdowns, no fake scarcity.</p>
        </div>
        <PricingClient session={session} stripeConfigured={stripeConfigured} />
        <section className="pricing-faq" id="faq">
          <h2>Before you pay.</h2>
          <div className="faq">
            <details><summary>What exactly is free?</summary><p>Module 1 (six labs), two incidents, the staging cluster, the terminal, read-only prod views, and a read-only log viewer. No credit card.</p></details>
            <details><summary>Is this a subscription or one-time?</summary><p>Pro is $24/month or $199/year. Team is $99/month for five seats. Cancel anytime; the copy is honest about when access ends.</p></details>
            <details><summary>Do I need Stripe to use the demo?</summary><p>No. In local/dev without Stripe keys, the upgrade button activates a clearly labelled demo entitlement. No card form is shown and no payment is taken.</p></details>
            <details><summary>What happens to my progress if I cancel?</summary><p>Your progress is local-first in this build. In production, progress is tied to your account and remains readable after downgrade; Pro-only labs become locked again.</p></details>
            <details><summary>Can I expense this?</summary><p>That is between you and your manager. We can provide a receipt from Stripe in production. We will not pretend to be your employer’s procurement department.</p></details>
          </div>
        </section>
        <section className="pricing-foot-cta">
          <span className="eyebrow">Still deciding?</span>
          <h2>Start with the free module. It’s a real lab, not a teaser.</h2>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Link href={session ? '/ops/academy' : '/login'} className="btn btn-primary btn-lg">Start Module 1 free <Icon name="arrowRight" size={15} /></Link>
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="brand"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>STEVEDORE<small>CONTAINER OPS SIM</small></span></div>
        <div className="landing-footer-links"><Link href="/">Home</Link><Link href="/legal/privacy">Privacy</Link><Link href="/legal/terms">Terms</Link><Link href="/login">Sign in</Link></div>
        <span className="mono tiny dim">SIMULATED CLUSTERS · SYNTHETIC DATA</span>
      </footer>
    </div>
  );
}
