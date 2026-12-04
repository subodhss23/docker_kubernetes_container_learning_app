import Link from 'next/link';
import { getSession } from '@/lib/auth';
import Icon from '@/components/ui/Icon';

export const metadata = {
  title: 'STEVEDORE — container ops simulator',
  description: 'A 100-hour container and Kubernetes operations simulator. Run the platform, get paged, roll back, restore, and learn the job.',
};

const MODULES = [
  ['01', 'Container Fundamentals', 'What a container actually is, then build, run, inspect, and kill one.'],
  ['02', 'Images, Builds & Registries', 'Digests, layers, scans, and why latest is a lie.'],
  ['03', 'Container Networking', 'Namespaces, veth, DNS, CNI, and the timeout that wasn’t DNS.'],
  ['04', 'Storage & State', 'Volumes, PVCs, snapshots, and the data that does not come back.'],
  ['05', 'Kubernetes Foundations', 'Desired state, ownership, manifests, selectors, services.'],
  ['06', 'Scheduling & Node Health', 'Requests, taints, eviction, capacity, and draining without an outage.'],
  ['07', 'Config, Secrets & Container Health', 'Probes, exit codes, OOM, and the health timeline.'],
  ['08', 'Services, Ingress & Policy', '502s, CoreDNS, TLS expiry, and default-deny.'],
  ['09', 'Rollouts, Rollbacks & Release', 'Canary, revision diffs, pause, abort, and verified rollback.'],
  ['10', 'Observability', 'Logs, metrics, traces, SLOs, alerts, and log-based paging.'],
  ['11', 'Backup, Restore & DR', 'etcd, PVCs, RPO/RTO, restore drills, and proof.'],
  ['12', 'Enterprise Operations', 'Multi-tenancy, RBAC, failover, runbooks, postmortems.'],
];

export default async function LandingPage() {
  const session = await getSession();
  return (
    <div className="landing">
      <header className="landing-nav">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>STEVEDORE<small>CONTAINER OPS SIM</small></span>
        </Link>
        <nav className="landing-links" aria-label="Landing navigation">
          <a href="#inside">Inside</a>
          <a href="#curriculum">Curriculum</a>
          <a href="#pricing">Pricing</a>
          <Link href="/pricing">Plans</Link>
        </nav>
        <div className="landing-nav-actions">
          {session ? <Link href="/ops" className="btn btn-primary">Open console <Icon name="arrowRight" size={14} /></Link> : <><Link href="/login" className="btn btn-ghost">Sign in</Link><Link href="/login" className="btn btn-primary">Start free <Icon name="arrowRight" size={14} /></Link></>}
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">100 hours · containers + kubernetes · no videos</span>
            <h1>Every platform has a bad night. Learn to fix it.</h1>
            <p className="hero-sub">STEVEDORE drops you into the on-call rotation of a fictional infrastructure team. Real commands, live dashboards, broken clusters, and consequences. You bring the terminal; we bring the 3 AM.</p>
            <div className="row" style={{ marginTop: 24 }}>
              <Link href={session ? '/ops' : '/login'} className="btn btn-primary btn-lg">{session ? 'Open the console' : 'Start your first shift'} <Icon name="arrowRight" size={15} /></Link>
              <a href="#inside" className="btn btn-lg">See what’s inside</a>
            </div>
            <div className="hero-notes">
              <span><Icon name="check" size={13} /> No credit card</span>
              <span><Icon name="check" size={13} /> Module 1 free</span>
              <span><Icon name="check" size={13} /> Runs locally</span>
            </div>
          </div>

          <div className="hero-console" aria-label="Simulated terminal preview">
            <div className="hero-console-bar">
              <span className="mono">sre@prod-use1</span>
              <span className="hero-live"><span className="live-dot" /> LIVE</span>
              <span className="mono dim">02:14 UTC</span>
            </div>
            <div className="hero-terminal">
              <div><span className="prompt">sre@prod-use1:~/incidents $</span> <span className="cmd">kubectl get pods -n checkout</span></div>
              <div className="out">NAME                          READY   STATUS             RESTARTS   AGE</div>
              <div className="out">checkout-api-7d9c8f6b5-x2k4p   1/1   Running            0          4h</div>
              <div className="out">checkout-api-7d9c8f6b5-m8q7r   0/1   CrashLoopBackOff   6          9m</div>
              <div className="out">checkout-api-7d9c8f6b5-v9n2c   1/1   Running            0          4h</div>
              <div><span className="prompt">sre@prod-use1:~/incidents $</span> <span className="cmd">kubectl logs checkout-api-7d9c8f6b5-m8q7r --previous</span></div>
              <div className="err">FATAL: invalid configuration: CHECKOUT_MODE</div>
              <div className="err">must be one of strict|lenient, got "production-ish"</div>
              <div><span className="prompt">sre@prod-use1:~/incidents $</span> <span className="cursor">▊</span></div>
            </div>
            <div className="hero-dashboard">
              <div className="hero-kpi"><span>error budget</span><b>41m</b><em>burning</em></div>
              <div className="hero-kpi"><span>ready pods</span><b>231/234</b><em>3 short</em></div>
              <div className="hero-kpi"><span>p99</span><b>312ms</b><em>SEV2</em></div>
            </div>
            <div className="hero-caption mono">SIMULATED CLUSTER · THE COMMANDS ARE REAL TO THE MODEL</div>
          </div>
        </section>

        <section className="landing-metrics">
          <div><b>72</b><span>lessons &amp; labs</span></div>
          <div><b>20</b><span>incidents</span></div>
          <div><b>3</b><span>capstones</span></div>
          <div><b>100h</b><span>focused path</span></div>
          <div><b>4</b><span>signals: logs, metrics, traces, events</span></div>
        </section>

        <section className="landing-section" id="inside">
          <div className="section-head">
            <span className="eyebrow">The console</span>
            <h2>It looks like the tools you already stare at. It behaves like a platform.</h2>
            <p>Nine operational tabs, one terminal, and a state machine underneath all of it. Graphs are evidence. Buttons actually do the thing.</p>
          </div>
          <div className="feature-grid">
            <div className="feature-card feature-wide">
              <div className="feature-kicker"><Icon name="dashboard" size={15} /> Command Center</div>
              <h3>A NOC wall that tells the truth.</h3>
              <p>SLOs, error budgets, cluster pulse, backup posture, container health, live events, and the incident rail. Time range and pause affect every panel.</p>
              <div className="mini-chart"><span style={{ height: '38%' }} /><span style={{ height: '55%' }} /><span style={{ height: '43%' }} /><span style={{ height: '72%' }} /><span style={{ height: '61%' }} /><span style={{ height: '86%' }} /><span style={{ height: '69%' }} /><span style={{ height: '94%' }} /><span style={{ height: '78%' }} /><span style={{ height: '88%' }} /></div>
            </div>
            <div className="feature-card">
              <div className="feature-kicker"><Icon name="terminal" size={15} /> Terminal</div>
              <h3>kubectl, docker, helm, etcdctl, velero.</h3>
              <p>Tab completion, history, logs -f, --previous, rollout undo, backup and restore. The same state drives the UI.</p>
              <div className="mini-code"><span className="cmd">$ kubectl rollout undo deploy/checkout-api</span><br /><span className="ok">deployment.apps/checkout-api rolled back</span></div>
            </div>
            <div className="feature-card">
              <div className="feature-kicker"><Icon name="logs" size={15} /> Logs</div>
              <h3>Previous logs are where the crash is.</h3>
              <p>The log explorer has facets, live tail, saved searches, log-based alerts, retention, and a histogram.</p>
              <div className="mini-log"><span className="lv err">ERROR</span> invalid configuration: CHECKOUT_MODE<span className="lv">GET /healthz 404</span></div>
            </div>
            <div className="feature-card">
              <div className="feature-kicker"><Icon name="recovery" size={15} /> Recovery</div>
              <h3>A backup is a rumor until restored.</h3>
              <p>Coverage matrix, restore points, preflight, checksums, partial failures, RPO/RTO, and DR drills.</p>
              <div className="mini-coverage"><span /><span className="ok" /><span className="ok" /><span className="warn" /><span className="ok" /><span className="ok" /><span className="ok" /><span className="ok" /><span className="bad" /></div>
            </div>
            <div className="feature-card">
              <div className="feature-kicker"><Icon name="deploy" size={15} /> Deploy</div>
              <h3>Canary, pause, abort, roll back, verify.</h3>
              <p>Multi-region rollout pipelines with revision diffs, blast radius, preflight checks, and real pod replacement.</p>
              <div className="mini-pipeline"><span className="done">staging</span><span className="active">use1 25%</span><span>euw1</span><span>apse1</span></div>
            </div>
            <div className="feature-card">
              <div className="feature-kicker"><Icon name="health" size={15} /> Health</div>
              <h3>Probes, exits, restarts, OOM.</h3>
              <p>A container health timeline instead of a status label. Liveness vs readiness vs startup, with evidence.</p>
              <div className="mini-health"><span /><span /><span /><span className="ok" /><span /><span className="bad" /><span className="bad" /><span className="ok" /><span className="ok" /></div>
            </div>
          </div>
        </section>

        <section className="landing-section" id="curriculum">
          <div className="section-head">
            <span className="eyebrow">The 100-hour path</span>
            <h2>From “what is a container” to multi-region recovery.</h2>
            <p>Twelve modules, six labs each. The first module is free. Then 20 incidents, three capstones, and two practical assessments.</p>
          </div>
          <div className="module-grid">
            {MODULES.map(([num, title, desc]) => (
              <div className="module-card" key={num}>
                <span className="module-num">{num}</span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 18 }}>
            <Link href="/login" className="btn btn-primary">Start Module 1 free <Icon name="arrowRight" size={14} /></Link>
            <Link href="/pricing" className="btn">See the full plan</Link>
          </div>
        </section>

        <section className="landing-section split-section" id="pricing">
          <div>
            <span className="eyebrow">Pricing</span>
            <h2>Free to start. $24/month when you want the whole dock.</h2>
            <p className="muted" style={{ marginTop: 12, maxWidth: '52ch' }}>No countdowns. No fake scarcity. Module 1 and two incidents are free forever. Pro unlocks the other 66 labs, 18 incidents, capstones, assessments, deploy/rollback, full observability, and Recovery.</p>
            <div className="price-line"><b>$24</b><span>/month</span><em>or $199/year · cancel anytime</em></div>
            <div className="row">
              <Link href="/login" className="btn btn-primary">Start free</Link>
              <Link href="/pricing" className="btn">Compare plans</Link>
            </div>
          </div>
          <div className="pro-card">
            <span className="badge lime">Operator / Pro</span>
            <h3>Everything that makes the incidents interesting.</h3>
            <ul className="dot-list">
              <li>12 modules, 72 labs, 20 incidents, 3 capstones</li>
              <li>All clusters and multi-region deploy actions</li>
              <li>Full log explorer, trace waterfall, SLO burn</li>
              <li>Recovery, restore drills, RPO/RTO evidence</li>
              <li>Progress export and priority hints</li>
            </ul>
            <Link href="/login" className="btn btn-primary" style={{ width: '100%', marginTop: 16 }}>Start Module 1 free</Link>
            <span className="tiny dim" style={{ display: 'block', textAlign: 'center', marginTop: 8 }}>No card required. Demo mode is clearly labelled.</span>
          </div>
        </section>

        <section className="landing-section">
          <div className="section-head">
            <span className="eyebrow">FAQ</span>
            <h2>Questions people ask before the first shift.</h2>
          </div>
          <div className="faq">
            <details><summary>Is this a real Kubernetes cluster?</summary><p>No. It is a deterministic simulation with a real command surface. Commands mutate a cluster state machine and the dashboards react. This is deliberate: it runs locally, deploys in Podman, and never gives a learner root on a real host.</p></details>
            <details><summary>Do I need to know Kubernetes already?</summary><p>You need basic terminal comfort. Module 1 starts at containers and builds up. If you already know Docker, you can move faster through the first labs; nothing is locked by a quiz.</p></details>
            <details><summary>What do I actually learn in 100 hours?</summary><p>How to run containers, debug health and scheduling, read logs and SLOs, roll back a bad release, restore a namespace, recover etcd, and operate a multi-region platform without guessing.</p></details>
            <details><summary>Does the terminal run on my machine?</summary><p>No host execution. The shell is a pure JavaScript interpreter over the simulation state. It supports the commands listed in the terminal help. This is safer and makes the whole app deployable as a stateless web app.</p></details>
            <details><summary>Can I use this at work?</summary><p>The skills transfer. The clusters, company, incidents, and data are synthetic. Do not use the fictional Vela Systems details as real production guidance; use the runbooks and the judgment.</p></details>
          </div>
        </section>

        <section className="landing-cta">
          <span className="eyebrow">The pager is fake. The muscle memory isn’t.</span>
          <h2>Clock in. Break something. Fix it.</h2>
          <p>Module 1 is free. The first incident is waiting.</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Link href={session ? '/ops' : '/login'} className="btn btn-primary btn-lg">{session ? 'Open the console' : 'Start your first shift'} <Icon name="arrowRight" size={15} /></Link>
            <Link href="/pricing" className="btn btn-lg">See pricing</Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>STEVEDORE<small>CONTAINER OPS SIM</small></span>
        </div>
        <div className="landing-footer-links">
          <Link href="/pricing">Pricing</Link>
          <Link href="/legal/privacy">Privacy</Link>
          <Link href="/legal/terms">Terms</Link>
          <a href="#inside">Inside</a>
          <a href="#curriculum">Curriculum</a>
        </div>
        <span className="mono tiny dim">SIMULATED CLUSTERS · SYNTHETIC DATA · 2026</span>
      </footer>
    </div>
  );
}
