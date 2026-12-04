import Link from 'next/link';

export const metadata = { title: 'Privacy — STEVEDORE' };

export default function PrivacyPage() {
  return (
    <div className="legal-page">
      <header className="landing-nav"><Link href="/" className="brand"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>STEVEDORE<small>CONTAINER OPS SIM</small></span></Link><div className="landing-nav-actions"><Link href="/" className="btn btn-ghost">Home</Link><Link href="/login" className="btn btn-primary">Sign in</Link></div></header>
      <main className="legal-body">
        <span className="eyebrow">Privacy / plain language</span>
        <h1>Privacy, without the fog machine.</h1>
        <p className="legal-lede">STEVEDORE is a learning simulation. In this build, the important data stays in your browser. When production auth, Postgres, and PostHog are enabled, this page will describe exactly what is stored and why.</p>
        <h2>What stays local</h2>
        <p>Simulation state, lesson progress, XP, terminal history, quiz answers, and preferences are stored in your browser’s localStorage. They are not sent to a STEVEDORE server in this build. Clearing site data removes them.</p>
        <h2>What leaves the browser</h2>
        <p>If Google OAuth is configured, signing in sends the standard OAuth profile (name, email, picture) to the app server to create a signed session cookie. If Stripe is configured, checkout goes through Stripe and the app receives a checkout session ID to verify entitlement. If PostHog is configured and you have not opted out, product events are sent to PostHog. The event list is documented in the build brief and excludes raw commands, log lines, and email addresses.</p>
        <h2>What we do not collect</h2>
        <p>No passwords. No payment card details touch this app; Stripe hosts the card form. No raw terminal arguments. No log contents. No precise location. No real cluster credentials. No real customer data — the Vela Systems world is synthetic.</p>
        <h2>Your controls</h2>
        <p>Settings includes an analytics toggle and a progress export. Demo mode can be cleared by removing site data. In production, account deletion and data export will be available from Settings; the Postgres schema includes the audit and deletion seams for it.</p>
        <h2>Contact</h2>
        <p>This is a simulation and a prototype. For a production deployment, replace this page with your legal entity, data-processor list, retention periods, and a real contact address. Do not ship placeholder legal copy as a promise.</p>
        <div className="callout warn"><b>Honest caveat:</b> this page is intentionally explicit about what is simulated and what is not. It is not legal advice and it is not a substitute for a real privacy review before taking payments.</div>
        <p><Link href="/" className="link">Back to STEVEDORE</Link></p>
      </main>
    </div>
  );
}
