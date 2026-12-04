'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { planLabel } from '@/lib/format';

export default function SettingsClient({ stripeConfigured }) {
  const sim = useSim();
  const { session, plan, prefs, setPref, progress, state, resetSim, resetProgress, upgradeDemo, signOut, toast } = sim;
  const [confirm, setConfirm] = useState(null);

  function exportProgress() {
    const payload = { exportedAt: new Date().toISOString(), app: 'stevedore', session: { name: session.name, email: session.email }, plan, prefs, progress };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stevedore-progress.json';
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Progress exported', message: 'A local JSON snapshot. No account, no server round-trip.', type: 'success' });
  }

  return (
    <div className="page settings-page">
      <div className="page-head">
        <div><span className="eyebrow">Preferences / account</span><h1>Settings</h1><div className="sub">Profile, plan, appearance, analytics, and the simulation controls. Nothing here is decorative.</div></div>
        <div className="head-actions"><span className="badge ghost">{planLabel(plan)}</span><Link href="/pricing" className="btn">Plans & billing</Link></div>
      </div>

      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head"><div className="panel-title"><h3>Profile</h3></div></div>
          <div className="panel-body">
            <div className="profile-row"><span className="avatar lg" style={{ background: session.color || 'var(--lime)' }}>{session.name?.slice(0, 1)}</span><div><b>{session.name}</b><span>{session.email}</span><em>{session.role} / {session.team} · {session.provider === 'google' ? 'Google identity' : 'demo identity'}</em></div></div>
            <dl className="kv" style={{ marginTop: 16 }}><dt>timezone</dt><dd>UTC (simulation)</dd><dt>shift</dt><dd>02:14–10:14 UTC</dd><dt>provider</dt><dd className="mono">{session.provider}</dd></dl>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-title"><h3>Plan</h3></div><span className={`badge ${plan === 'free' ? 'ghost' : 'lime'}`}>{planLabel(plan)}</span></div>
          <div className="panel-body">
            <p className="small muted">{plan === 'free' ? 'Module 1 and two incidents are free. Pro unlocks the rest of the 100-hour path.' : 'The full dock is unlocked. No fake renewal date; Stripe manages real billing when configured.'}</p>
            <div className="row" style={{ marginTop: 12 }}>{plan === 'free' ? <>{stripeConfigured ? <Link href="/pricing" className="btn btn-primary">Upgrade with Stripe</Link> : <button className="btn btn-primary" onClick={() => upgradeDemo('pro')}>Activate demo Pro</button>}<Link href="/pricing" className="btn">Compare plans</Link></> : <Link href="/pricing" className="btn">Manage plan</Link>}</div>
            <div className="callout" style={{ marginTop: 12 }}>{stripeConfigured ? 'Stripe is configured; upgrades go through hosted Checkout. No card details touch this app.' : 'Demo activation writes a signed entitlement cookie. It takes no payment and shows no fake card form.'}</div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-title"><h3>Appearance</h3></div></div>
          <div className="panel-body stack">
            <div className="setting-row"><div><b>Theme</b><span>Dark default, warm blueprint light.</span></div><div className="btn-group">{[['dark', 'Dark'], ['light', 'Light'], ['system', 'System']].map(([v, l]) => <button key={v} className="btn" data-active={prefs.theme === v} onClick={() => setPref('theme', v)}>{l}</button>)}</div></div>
            <div className="setting-row"><div><b>Density</b><span>Comfortable for reading, compact for tables.</span></div><div className="btn-group">{[['comfortable', 'Comfortable'], ['compact', 'Compact']].map(([v, l]) => <button key={v} className="btn" data-active={prefs.density === v} onClick={() => setPref('density', v)}>{l}</button>)}</div></div>
            <div className="setting-row"><div><b>Reduced motion</b><span>Stops chart drawing and non-essential transitions.</span></div><button className="switch" role="switch" aria-checked={prefs.reducedMotion} onClick={() => setPref('reducedMotion', !prefs.reducedMotion)} aria-label="Reduced motion" /></div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-title"><h3>Analytics & notifications</h3></div></div>
          <div className="panel-body stack">
            <div className="setting-row"><div><b>Product analytics</b><span>PostHog, consent-aware. No raw commands, log lines, or email.</span></div><button className="switch" role="switch" aria-checked={prefs.analyticsConsent} onClick={() => setPref('analyticsConsent', !prefs.analyticsConsent)} aria-label="Analytics consent" /></div>
            <div className="setting-row"><div><b>Incident notifications</b><span>Show firing incident alerts in the bell.</span></div><button className="switch" role="switch" aria-checked={prefs.notifyIncidents !== false} onClick={() => setPref('notifyIncidents', prefs.notifyIncidents === false)} aria-label="Incident notifications" /></div>
            <div className="setting-row"><div><b>Backup notifications</b><span>Show backup-controller alerts.</span></div><button className="switch" role="switch" aria-checked={prefs.notifyBackups !== false} onClick={() => setPref('notifyBackups', prefs.notifyBackups === false)} aria-label="Backup notifications" /></div>
            <div className="setting-row"><div><b>Rollout notifications</b><span>Show argo/rollout alerts.</span></div><button className="switch" role="switch" aria-checked={prefs.notifyRollouts !== false} onClick={() => setPref('notifyRollouts', prefs.notifyRollouts === false)} aria-label="Rollout notifications" /></div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-title"><h3>Simulation</h3></div><span className={`badge ${state.paused ? 'amber' : 'lime'}`}>{state.paused ? 'paused' : 'live'}</span></div>
          <div className="panel-body stack">
            <div className="setting-row"><div><b>Live data</b><span>Pause the 3s tick without losing state.</span></div><button className="switch" role="switch" aria-checked={!state.paused} onClick={() => sim.apply({ type: 'TOGGLE_PAUSE' })} aria-label="Live data" /></div>
            <div className="setting-row"><div><b>Reset simulation</b><span>Back to the 02:14 UTC seed. Progress untouched.</span></div><button className="btn btn-sm" onClick={() => setConfirm('sim')}>Reset</button></div>
            <div className="setting-row"><div><b>Reset all progress</b><span>Clears XP, lessons, incidents, and terminal history.</span></div><button className="btn btn-sm btn-danger" onClick={() => setConfirm('progress')}>Reset</button></div>
            <div className="setting-row"><div><b>Export progress</b><span>A local JSON snapshot.</span></div><button className="btn btn-sm" onClick={exportProgress}>Export</button></div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-title"><h3>Keyboard</h3></div></div>
          <div className="panel-body">
            <div className="shortcut-grid"><span>Command palette</span><kbd>⌘ K</kbd><span>Product tour</span><kbd>?</kbd><span>Close dialog</span><kbd>Esc</kbd><span>Terminal history</span><kbd>↑ / ↓</kbd><span>Terminal interrupt</span><kbd>Ctrl C</kbd><span>Clear terminal</span><kbd>Ctrl L</kbd></div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-title"><h3>About</h3></div></div>
          <div className="panel-body">
            <dl className="kv"><dt>version</dt><dd className="mono">1.1.0</dd><dt>sim schema</dt><dd className="mono">v{state.version}</dd><dt>tick</dt><dd className="mono">{state.tick}</dd><dt>mode</dt><dd>{plan === 'free' ? 'demo' : 'operator'}</dd><dt>host execution</dt><dd>never</dd></dl>
            <p className="tiny dim" style={{ marginTop: 12 }}>STEVEDORE is a simulated platform. Vela Systems, the clusters, the incidents, and the data are synthetic. The commands are real to the model, not to your machine.</p>
            <div className="row" style={{ marginTop: 12 }}><button className="btn btn-sm" onClick={() => window.dispatchEvent(new Event('stevedore:start-tour'))}><Icon name="command" size={12} /> Replay tour</button><button className="btn btn-sm btn-danger" onClick={signOut}>Sign out</button></div>
          </div>
        </section>
      </div>

      {confirm ? (
        <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setConfirm(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Confirm reset">
            <div className="modal-head"><div><span className="eyebrow">Destructive</span><h2>{confirm === 'sim' ? 'Reset the simulation?' : 'Reset all progress?'}</h2></div><span className="badge coral">confirm</span></div>
            <div className="modal-body"><p className="muted" style={{ fontSize: 13, lineHeight: 1.65 }}>{confirm === 'sim' ? 'Every cluster, pod, log, rollout, backup, and restore point returns to 02:14 UTC. Your lessons and XP stay.' : 'XP, lesson history, incident history, quiz answers, and terminal history are cleared. The simulation state stays.'}</p></div>
            <div className="modal-foot"><button className="btn" onClick={() => setConfirm(null)}>Cancel</button><button className="btn btn-danger" onClick={() => { if (confirm === 'sim') resetSim(); else resetProgress(); setConfirm(null); }}>Yes, reset</button></div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
