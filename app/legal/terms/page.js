import Link from 'next/link';

export const metadata = { title: 'Terms — STEVEDORE' };

export default function TermsPage() {
  return (
    <div className="legal-page">
      <header className="landing-nav"><Link href="/" className="brand"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>STEVEDORE<small>CONTAINER OPS SIM</small></span></Link><div className="landing-nav-actions"><Link href="/" className="btn btn-ghost">Home</Link><Link href="/login" className="btn btn-primary">Sign in</Link></div></header>
      <main className="legal-body">
        <span className="eyebrow">Terms / plain language</span>
        <h1>Use the simulator. Don’t confuse it for production.</h1>
        <p className="legal-lede">This build is a learning prototype. The clusters, incidents, company, and data are fictional. The terminal is a simulation; it never executes commands on your machine or a real cluster.</p>
        <h2>What you get</h2>
        <p>Access to a simulated container/Kubernetes operations environment, lessons, labs, incidents, and dashboards. Free accounts get Module 1 and two incidents. Paid plans unlock the rest. Demo activation is clearly labelled and takes no payment.</p>
        <h2>What you should not do</h2>
        <p>Do not treat the fictional runbooks as production change approval. Do not attempt to use the terminal to attack real systems; it has no network or host access. Do not resell, scrape, or redistribute the content as your own training product.</p>
        <h2>No warranty</h2>
        <p>The simulation is provided as-is for practice. It is not a certification, a guarantee of employment, or a substitute for your organization’s change management and security review.</p>
        <h2>Billing</h2>
        <p>When Stripe is configured, subscriptions are managed by Stripe. Prices and cancellation terms are shown before checkout. In demo mode, no charge is made. We do not use fake countdowns or pretend seats are running out.</p>
        <h2>Content and IP</h2>
        <p>Vela Systems, the incident narratives, and the curriculum are synthetic content created for this product. Kubernetes, Docker, Prometheus, Grafana, and other tool names are trademarks of their respective owners; STEVEDORE is not affiliated with them.</p>
        <h2>Changes</h2>
        <p>This is a prototype. Breaking changes, content additions, and schema migrations are expected. The changelog is the source of truth for what changed.</p>
        <div className="callout warn"><b>Honest caveat:</b> replace this page with counsel-reviewed terms and your real entity details before charging customers.</div>
        <p><Link href="/" className="link">Back to STEVEDORE</Link></p>
      </main>
    </div>
  );
}
