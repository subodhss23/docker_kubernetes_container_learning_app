'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Icon from '@/components/ui/Icon';

const DEMO = [
  { id: 'demo-maya', name: 'Maya Chen', role: 'SRE II', team: 'Platform', color: 'var(--lime)', note: 'The one who reads the runbook.' },
  { id: 'demo-sam', name: 'Sam Rivera', role: 'Platform Engineer', team: 'Platform', color: 'var(--ice)', note: 'The one who wrote the runbook. Probably.' },
];

export default function LoginClient({ googleEnabled, demoEnabled }) {
  const router = useRouter();
  const search = useSearchParams();
  const rawNext = search.get('next') || '/ops';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/ops';
  const error = search.get('error');
  const [busy, setBusy] = useState(null);
  const [formError, setFormError] = useState('');

  async function demoLogin(identity) {
    setBusy(identity);
    setFormError('');
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identity }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start the demo session.');
      window.location.href = next;
    } catch (e) {
      setFormError(e.message);
      setBusy(null);
    }
  }

  return (
    <div className="auth-shell">
      <section className="auth-story">
        <Link href="/" className="brand" aria-label="STEVEDORE home">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <span>STEVEDORE<small>CONTAINER OPS SIM</small></span>
        </Link>
        <div className="auth-story-body">
          <span className="eyebrow">Vela Systems / platform on-call</span>
          <h1>Every platform has a bad night. This is where you learn to fix them.</h1>
          <p>100 hours of containers, Kubernetes, logs, rollbacks, backups, and the kind of on-call judgment you only get from consequences. The terminal is a simulation. The muscle memory is not.</p>
          <div className="auth-proof">
            <div><b>72</b><span>labs</span></div>
            <div><b>20</b><span>incidents</span></div>
            <div><b>3</b><span>capstones</span></div>
            <div><b>100h</b><span>path</span></div>
          </div>
          <div className="auth-quote">
            <span className="mono">02:14 UTC</span>
            <p>“The good news: it’s not DNS. The bad news: it’s the thing DNS points at.”</p>
          </div>
        </div>
        <div className="auth-foot mono">SIMULATED CLUSTERS · SYNTHETIC DATA · NO REAL HOSTS</div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-inner">
          <div className="auth-panel-head">
            <span className="eyebrow">Sign in</span>
            <h2>Clock in.</h2>
            <p className="muted">Pick a demo identity for local development, or use Google when it is configured.</p>
          </div>

          {error ? <div className="error-box" style={{ marginBottom: 14 }}>Google sign-in could not complete ({error.replaceAll('_', ' ')}). Try again or use an available sign-in method.</div> : null}
          {formError ? <div className="error-box" style={{ marginBottom: 14 }}>{formError}</div> : null}

          {googleEnabled ? (
            <a className="btn btn-primary btn-lg google-btn" href="/api/auth/google/start">
              <span className="google-g">G</span> Continue with Google
            </a>
          ) : (
            <div className="google-disabled">
              <button className="btn btn-lg" disabled aria-disabled="true"><span className="google-g">G</span> Continue with Google</button>
              <span>Google OAuth is not configured in this environment. That is expected for local dev.</span>
            </div>
          )}

          {demoEnabled ? <div className="auth-divider"><span>or use a demo identity</span></div> : <div className="callout" style={{ marginTop: 16 }}><b>Demo identities are disabled</b> because Google OAuth is configured. Sign in with Google; use a demo identity only in local development.</div>}

          {demoEnabled ? <div className="demo-list">
            {DEMO.map((u) => (
              <button key={u.id} className="demo-account" onClick={() => demoLogin(u.id)} disabled={Boolean(busy)}>
                <span className="avatar lg" style={{ background: u.color }}>{u.name.slice(0, 1)}</span>
                <span className="demo-meta">
                  <b>{u.name}</b>
                  <span>{u.role} / {u.team}</span>
                  <em>{u.note}</em>
                </span>
                <span className="demo-action">{busy === u.id ? 'Clocking in…' : <Icon name="arrowRight" size={16} />}</span>
              </button>
            ))}
          </div> : null}

          <div className="auth-note">
            <Icon name="shield" size={14} />
            <span>{demoEnabled ? 'Demo mode is local-first. No password, no database, no real cluster. Production adds Google OAuth and Postgres persistence.' : 'Google sign-in is active. The demo identity path is disabled in this configuration; local development still supports it.'}</span>
          </div>

          <p className="auth-fineprint">By signing in you agree to the <Link href="/legal/terms" className="link">terms</Link> and <Link href="/legal/privacy" className="link">privacy note</Link>. This is a simulation, not a real cloud account.</p>
        </div>
      </section>
    </div>
  );
}
