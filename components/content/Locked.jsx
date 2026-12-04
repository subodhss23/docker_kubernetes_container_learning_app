import Link from 'next/link';
import Icon from '@/components/ui/Icon';

export default function Locked({ title, kind = 'lab', feature = 'Pro content', summary, bullets = [] }) {
  return (
    <div className="page">
      <div className="locked">
        <span className="eyebrow">Pro content / {kind}</span>
        <div className="locked-mark"><Icon name="lock" size={30} /></div>
        <h1>{title}</h1>
        <p className="locked-sub">{summary || 'This one is behind the Pro line. The free dock covers Module 1 and two incidents; the rest of the 100-hour path is Operator.'}</p>
        <div className="locked-grid">
          <div className="panel">
            <div className="panel-head"><div className="panel-title"><h3>What unlocks</h3></div></div>
            <div className="panel-body">
              <ul className="dot-list">
                {(bullets.length ? bullets : [
                  'The full 12-module, 72-lab curriculum',
                  'All 20 incidents and the embedded incident terminal',
                  'Multi-region deploy, revision diff, pause/abort/rollback',
                  'Full log explorer, traces, SLO burn, and log-based alerts',
                  'Recovery, restore drills, RPO/RTO evidence',
                ]).map((b) => <li key={b}>{b}</li>)}
              </ul>
            </div>
          </div>
          <div className="panel locked-price">
            <span className="badge lime">Operator / Pro</span>
            <div className="pricing-price"><b>$24</b><span>/month</span><em>or $199/year</em></div>
            <p>Cancel anytime. Free users keep their progress and can revisit Module 1 and the two free incidents.</p>
            <Link href="/pricing" className="btn btn-primary" style={{ width: '100%' }}>See plans <Icon name="arrowRight" size={14} /></Link>
            <Link href="/ops/academy" className="btn btn-ghost" style={{ width: '100%' }}>Back to the free module</Link>
          </div>
        </div>
        <div className="callout" style={{ marginTop: 18 }}>
          <b>Why the wall exists:</b> the Pro labs are the ones with the expensive scenarios — multi-region rollbacks, log pipelines, etcd recovery. The free module is a real lab, not a teaser. No fake countdown, no “only 3 seats left.”
        </div>
      </div>
    </div>
  );
}
