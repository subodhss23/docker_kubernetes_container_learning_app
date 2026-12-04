'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSim } from '@/components/sim/SimProvider';
import Icon from '@/components/ui/Icon';
import { relTime, clockUTC, planLabel as formatPlanLabel } from '@/lib/format';
import { activeIncidents, kpis, backupPosture } from '@/lib/sim/selectors';

const NAV = [
  { section: 'Operations', items: [
    { href: '/ops', label: 'Command Center', icon: 'dashboard' },
    { href: '/ops/incidents', label: 'Incidents', icon: 'incident' },
    { href: '/ops/clusters', label: 'Clusters', icon: 'cluster' },
    { href: '/ops/workloads', label: 'Workloads', icon: 'workload' },
    { href: '/ops/deploy', label: 'Deploy', icon: 'deploy', pro: true },
  ] },
  { section: 'Platform', items: [
    { href: '/ops/registry', label: 'Registry', icon: 'registry' },
    { href: '/ops/observability', label: 'Observability', icon: 'observability' },
    { href: '/ops/recovery', label: 'Recovery', icon: 'recovery', pro: true },
  ] },
  { section: 'Workbench', items: [
    { href: '/ops/terminal', label: 'Terminal', icon: 'terminal' },
    { href: '/ops/academy', label: 'Academy', icon: 'academy' },
  ] },
];

const TOUR = [
  { title: 'This is the Command Center.', body: 'The shift at a glance: SLOs, cluster health, backup posture, container health, and whatever is on fire. Every number is wired to the simulation, not a screenshot.', href: '/ops' },
  { title: 'Incidents are the job.', body: 'Open the queue, read the signal, then solve it in the embedded terminal. The checks are evidence-based; the debrief is how the lesson sticks.', href: '/ops/incidents' },
  { title: 'The terminal is the product.', body: 'kubectl, docker, helm, etcdctl, velero. Tab completion, history, previous logs, rollouts, restores. It mutates the same state as the dashboards.', href: '/ops/terminal' },
  { title: 'Logs are evidence.', body: 'Query, filter, tail, and correlate. The log explorer includes previous-container logs because that is where the crash usually is.', href: '/ops/observability?view=logs' },
  { title: 'Ship, pause, roll back.', body: 'Run a multi-region canary, read the revision diff, and roll back with a blast radius. The deploy screen actually creates and replaces pods.', href: '/ops/deploy' },
  { title: 'A backup is a rumor until restored.', body: 'Recovery shows coverage, RPO/RTO, restore points, and drills. Restores run preflight and verification, not a toast that says success.', href: '/ops/recovery' },
  { title: 'The long game.', body: 'Twelve modules, 72 labs, 20 incidents, 3 capstones. The academy tracks what you can actually do, not what you watched.', href: '/ops/academy' },
  { title: 'You are on call.', body: 'The status bar always tells you the context, the tick, and the last backup. The pager is fake. The muscle memory is not.', href: '/ops' },
];

function Modal({ open, onClose, children, wide, label }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const root = ref.current;
    const focusables = () => root ? [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && el.offsetParent !== null) : [];
    window.setTimeout(() => focusables()[0]?.focus(), 30);
    const onKey = (e) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const nodes = focusables();
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      if (previous && previous.focus) previous.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={label || 'Dialog'}>
        {children}
      </div>
    </div>
  );
}

export default function OpsShell({ session, stripeConfigured, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const sim = useSim();
  const { state, plan, isPro, prefs, setPref, toast, toasts, dismissToast, paywall, closePaywall, upgradeDemo, resetSim, signOut } = sim;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [level, setLevel] = useState('comfortable');
  const [resetOpen, setResetOpen] = useState(false);
  const [clock, setClock] = useState('--:--:--');
  const [mounted, setMounted] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const paletteInput = useRef(null);

  const alerts = (state?.alerts || []).filter((a) => {
    if (a.status !== 'firing') return false;
    if (a.silencedUntil && Date.parse(a.silencedUntil) > Date.parse(state?.clock || Date.now())) return false;
    if (a.source === 'backup-controller' && prefs.notifyBackups === false) return false;
    if (a.source === 'argo-rollouts' && prefs.notifyRollouts === false) return false;
    if (a.incidentId && prefs.notifyIncidents === false) return false;
    return true;
  });
  const incidents = activeIncidents(state || { incidents: [] });
  const health = kpis(state || { pods: [], nodes: [], slos: [], rollouts: [], incidents: [], backups: { policies: [] } });
  const posture = backupPosture(state || { clusters: [], backups: { policies: [], drills: [] }, clock: new Date().toISOString() });
  const activeCluster = state?.clusters?.find((c) => c.id === state.activeClusterId) || state?.clusters?.[0];

  useEffect(() => {
    setMounted(true);
    setClock(clockUTC(new Date()));
    const id = window.setInterval(() => setClock(clockUTC(new Date())), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (!prefs.onboardingComplete) setHandoffOpen(true);
  }, [mounted, prefs.onboardingComplete]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setPaletteOpen(false);
        setNotificationsOpen(false);
        setUserOpen(false);
        setTourOpen(false);
        setMobileOpen(false);
      }
      if (e.key === '?' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        setTourOpen(true);
        setTourStep(0);
      }
    };
    const onTour = () => {
      setTourOpen(true);
      setTourStep(0);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('stevedore:start-tour', onTour);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('stevedore:start-tour', onTour);
    };
  }, []);

  useEffect(() => {
    if (paletteOpen) {
      setPaletteQuery('');
      setPaletteIndex(0);
      window.setTimeout(() => paletteInput.current?.focus(), 30);
    }
  }, [paletteOpen]);

  useEffect(() => {
    setMobileOpen(false);
    setUserOpen(false);
  }, [pathname]);

  const commands = useMemo(() => {
    const navCommands = NAV.flatMap((s) => s.items).map((item) => ({
      id: `go:${item.href}`,
      label: `Go to ${item.label}`,
      icon: item.icon,
      run: () => router.push(item.href),
      kind: 'Navigate',
    }));
    const incidentCommands = (state?.incidents || []).slice(0, 6).map((i) => ({
      id: `inc:${i.id}`,
      label: `Open incident — ${i.title}`,
      icon: 'incident',
      run: () => router.push(`/ops/incidents/${i.id}`),
      kind: 'Incident',
    }));
    return [
      ...navCommands,
      ...incidentCommands,
      { id: 'act:pause', label: state?.paused ? 'Resume live data' : 'Pause live data', icon: state?.paused ? 'play' : 'pause', run: () => sim.apply({ type: 'TOGGLE_PAUSE' }), kind: 'Action' },
      { id: 'act:tour', label: 'Start the product tour', icon: 'command', run: () => { setTourOpen(true); setTourStep(0); }, kind: 'Action' },
      { id: 'act:theme', label: 'Toggle dark / light theme', icon: 'eye', run: () => setPref('theme', prefs.theme === 'dark' ? 'light' : 'dark'), kind: 'Action' },
      { id: 'act:reset', label: 'Reset the simulation', icon: 'refresh', run: () => setResetOpen(true), kind: 'Danger' },
      { id: 'act:signout', label: 'Sign out', icon: 'user', run: signOut, kind: 'Action' },
    ];
  }, [router, state?.incidents, state?.paused, prefs.theme, setPref, sim, signOut]);

  const filteredCommands = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.label} ${c.kind}`.toLowerCase().includes(q));
  }, [commands, paletteQuery]);

  useEffect(() => {
    setPaletteIndex(0);
  }, [paletteQuery]);

  function runCommand(cmd) {
    setPaletteOpen(false);
    cmd.run();
  }

  function onPaletteKey(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setPaletteIndex((i) => Math.min(filteredCommands.length - 1, i + 1));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setPaletteIndex((i) => Math.max(0, i - 1));
    }
    if (e.key === 'Enter' && filteredCommands[paletteIndex]) runCommand(filteredCommands[paletteIndex]);
  }

  async function startCheckout(target = 'pro', interval = 'month') {
    if (!stripeConfigured) {
      await upgradeDemo(target);
      return;
    }
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ plan: target, interval }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      throw new Error(data.error || 'Checkout is not available.');
    } catch (error) {
      toast({ title: 'Checkout unavailable', message: `${error.message} Demo activation is still available.`, type: 'warn' });
    }
  }

  function finishHandoff(startTour) {
    setPref('onboardingComplete', true);
    setPref('experience', level);
    setHandoffOpen(false);
    if (startTour) {
      setTourOpen(true);
      setTourStep(0);
    }
  }

  function goTour(delta) {
    const next = Math.min(TOUR.length - 1, Math.max(0, tourStep + delta));
    setTourStep(next);
    if (TOUR[next]?.href) router.push(TOUR[next].href);
  }

  function finishTour() {
    setPref('tourComplete', true);
    setTourOpen(false);
    router.push('/ops');
  }

  const currentNav = NAV.flatMap((s) => s.items).find((i) => pathname === i.href || (i.href !== '/ops' && pathname.startsWith(i.href)));

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Primary">
        <div className="sidebar-brand">
          <Link href="/ops" className="brand" aria-label="STEVEDORE Command Center">
            <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
            <span>STEVEDORE<small>CONTAINER OPS SIM</small></span>
          </Link>
          <button className="icon-btn mobile-only" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
            <Icon name="x" />
          </button>
        </div>
        <div className="sidebar-scroll">
          {NAV.map((section) => (
            <div key={section.section}>
              <div className="nav-section">{section.section}</div>
              {section.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/ops' && pathname.startsWith(item.href));
                const locked = item.pro && !isPro;
                return (
                  <Link key={item.href} href={item.href} className="nav-item" data-active={active} aria-current={active ? 'page' : undefined}>
                    <Icon name={item.icon} />
                    <span className="nav-label">{item.label}</span>
                    {item.href === '/ops/incidents' && incidents.length ? <span className="nav-count">{incidents.length}</span> : null}
                    {locked ? <Icon name="lock" size={13} className="lock" /> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
        <div className="sidebar-foot">
          <div className="plan-card">
            <div className="plan-row">
              <span className="eyebrow" style={{ margin: 0 }}>{formatPlanLabel(plan)}</span>
              <span className="badge ghost">{sim.progress.xp || 0} XP</span>
            </div>
            <div className="plan-meter"><i style={{ width: `${Math.min(100, Math.max(4, (sim.progress.lessons?.length || 0) * 1.4))}%` }} /></div>
            <div className="spread" style={{ fontSize: 11, color: 'var(--ink-3)' }}>
              <span>{Object.keys(sim.progress.lessons || {}).length}/72 labs</span>
              <span>{sim.progress.minutes || 0}m invested</span>
            </div>
            {!isPro ? (
              <button className="btn btn-primary btn-sm" style={{ width: '100%', marginTop: 10 }} onClick={() => sim.showPaywall('Pro console')}>
                Unlock the full dock
              </button>
            ) : (
              <Link href="/ops/settings" className="btn btn-sm" style={{ width: '100%', marginTop: 10 }}>Manage plan</Link>
            )}
          </div>
          <div className="user-chip">
            <span className="avatar" style={{ background: session.color || 'var(--lime)' }}>{session.name?.slice(0, 1) || 'M'}</span>
            <div className="user-meta">
              <b>{session.name}</b>
              <span>{session.role} / {session.team}</span>
            </div>
          </div>
        </div>
      </aside>

      {mobileOpen ? <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} /> : null}

      <header className="topbar">
        <button className="icon-btn mobile-only" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
          <Icon name="menu" />
        </button>
        <div className="topbar-context">
          <select
            className="select"
            aria-label="Active cluster"
            value={state?.activeClusterId || 'prod-use1'}
            onChange={(e) => sim.apply({ type: 'SET_CLUSTER', clusterId: e.target.value })}
            style={{ width: 150, minHeight: 32, fontSize: 11, fontFamily: 'var(--font-mono)' }}
          >
            {state?.clusters?.map((c) => <option key={c.id} value={c.id}>{c.id}</option>)}
          </select>
          <select
            className="select desktop-only"
            aria-label="Time range"
            value={state?.timeRange || '1h'}
            onChange={(e) => sim.apply({ type: 'SET_RANGE', range: e.target.value })}
            style={{ width: 90, minHeight: 32, fontSize: 11, fontFamily: 'var(--font-mono)' }}
          >
            {['15m', '1h', '6h', '24h', '7d'].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button
            className={`icon-btn ${state?.paused ? '' : 'live'}`}
            aria-label={state?.paused ? 'Resume live data' : 'Pause live data'}
            title={state?.paused ? 'Resume live data' : 'Pause live data'}
            onClick={() => sim.apply({ type: 'TOGGLE_PAUSE' })}
          >
            <Icon name={state?.paused ? 'play' : 'pause'} />
            {!state?.paused ? <span className="ping" style={{ background: 'var(--lime)' }} /> : null}
          </button>
        </div>

        <div className="topbar-search">
          <button className="search-trigger" onClick={() => setPaletteOpen(true)} aria-label="Open command palette">
            <Icon name="search" size={14} />
            <span>Search commands, resources, incidents…</span>
            <kbd>⌘K</kbd>
          </button>
        </div>

        <div className="top-actions">
          <button className="icon-btn" onClick={() => setPaletteOpen(true)} aria-label="Command palette" title="Command palette">
            <Icon name="command" />
          </button>
          <button className="icon-btn" onClick={() => setNotificationsOpen(true)} aria-label={`Notifications, ${alerts.length} firing`} title="Notifications">
            <Icon name="bell" />
            {alerts.length ? <span className="ping" /> : null}
          </button>
          <button className="icon-btn desktop-only" onClick={() => setPref('theme', prefs.theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle colour theme" title="Toggle theme">
            <Icon name="eye" />
          </button>
          <div style={{ position: 'relative' }}>
            <button className="icon-btn" onClick={() => setUserOpen((v) => !v)} aria-expanded={userOpen} aria-label="User menu">
              <span className="avatar" style={{ width: 24, height: 24, fontSize: 9, background: session.color || 'var(--lime)' }}>{session.name?.slice(0, 1)}</span>
            </button>
            {userOpen ? (
              <div className="user-menu panel">
                <div className="user-menu-head">
                  <span className="avatar lg" style={{ background: session.color || 'var(--lime)' }}>{session.name?.slice(0, 1)}</span>
                  <div>
                    <b>{session.name}</b>
                    <div className="tiny dim">{session.email}</div>
                    <span className="badge ghost" style={{ marginTop: 5 }}>{formatPlanLabel(plan)}</span>
                  </div>
                </div>
                <Link href="/ops/settings" className="user-menu-item"><Icon name="settings" size={15} /> Settings</Link>
                <Link href="/pricing" className="user-menu-item"><Icon name="deploy" size={15} /> Plans & billing</Link>
                <button className="user-menu-item" onClick={() => { setUserOpen(false); setPref('theme', prefs.theme === 'dark' ? 'light' : 'dark'); }}><Icon name="eye" size={15} /> Switch to {prefs.theme === 'dark' ? 'light' : 'dark'} theme</button>
                <button className="user-menu-item" onClick={() => { setUserOpen(false); setTourOpen(true); setTourStep(0); }}><Icon name="command" size={15} /> Replay product tour</button>
                <button className="user-menu-item" onClick={() => { setUserOpen(false); setResetOpen(true); }}><Icon name="refresh" size={15} /> Reset simulation</button>
                <div className="divider" />
                <button className="user-menu-item danger" onClick={signOut}><Icon name="user" size={15} /> Sign out</button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <main className="main" id="main">{children}</main>

      <footer className="statusbar" aria-label="Simulation status">
        <span className="sb-item"><span className={`live-dot ${state?.paused ? 'paused' : ''}`} /> {state?.paused ? 'PAUSED' : 'LIVE'}</span>
        <span className="sb-item mono">{activeCluster?.id} / {activeCluster?.region}</span>
        <span className="sb-item mono">api {activeCluster?.apiLatency || 42}ms</span>
        <span className="sb-item hide-sm">{health.readyPods}/{health.desiredPods} pods ready</span>
        <span className="sb-item hide-sm">backup {relTime(posture.lastSnapshot, Date.parse(state?.clock || Date.now()))}</span>
        <span className="sb-item push mono">tick {state?.tick || 0} · {clock} UTC</span>
        <span className="sb-item hide-sm">build 1.0.0</span>
      </footer>

      {paletteOpen ? (
        <div className="palette" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setPaletteOpen(false)}>
          <div className="palette-box" role="dialog" aria-modal="true" aria-label="Command palette">
            <input ref={paletteInput} className="palette-input" placeholder="Jump to a screen, open an incident, run an action…" value={paletteQuery} onChange={(e) => setPaletteQuery(e.target.value)} onKeyDown={onPaletteKey} aria-label="Command search" />
            <div className="palette-list">
              {filteredCommands.length ? filteredCommands.map((cmd, i) => (
                <button key={cmd.id} className="palette-item" data-active={i === paletteIndex} onMouseEnter={() => setPaletteIndex(i)} onClick={() => runCommand(cmd)}>
                  <span className="p-icon"><Icon name={cmd.icon} size={16} /></span>
                  <span>{cmd.label}</span>
                  <kbd>{cmd.kind}</kbd>
                </button>
              )) : <div className="table-empty">No command matches “{paletteQuery}”. Try “pods”, “incident”, or “theme”.</div>}
            </div>
          </div>
        </div>
      ) : null}

      {notificationsOpen ? (
        <>
          <div className="drawer-overlay" onClick={() => setNotificationsOpen(false)} />
          <aside className="drawer" aria-label="Notifications">
            <div className="drawer-head">
              <div>
                <span className="eyebrow">Signal feed</span>
                <h2 style={{ fontSize: 20 }}>Notifications</h2>
              </div>
              <button className="icon-btn" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"><Icon name="x" /></button>
            </div>
            <div className="drawer-body stack">
              {alerts.length === 0 ? <div className="empty"><Icon name="check" className="empty-icon" /><h3>No firing alerts</h3><p>The platform is quiet. Statistically, this is when someone pushes to main without reading the diff.</p></div> : alerts.map((a) => (
                <div className="alert-card" key={a.id}>
                  <div className="spread">
                    <span className={`sev sev-${a.severity}`}><span className="dot" /> SEV{a.severity}</span>
                    <span className="tiny dim">{relTime(a.startedAt, Date.parse(state?.clock || Date.now()))}</span>
                  </div>
                  <b style={{ display: 'block', margin: '7px 0 4px', fontSize: 13 }}>{a.title}</b>
                  <div className="row" style={{ gap: 6 }}>
                    <span className="badge ghost">{a.source}</span>
                    <span className="badge ghost">{a.clusterId}</span>
                  </div>
                  <div className="row" style={{ marginTop: 10 }}>
                    <button className="btn btn-sm" onClick={() => sim.apply({ type: 'ACK_ALERT', id: a.id })} disabled={a.acknowledged}><Icon name="check" size={13} /> {a.acknowledged ? 'Acknowledged' : 'Acknowledge'}</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => sim.apply({ type: 'SILENCE_ALERT', id: a.id, minutes: 60 })}><Icon name="clock" size={13} /> Silence 1h</button>
                    {a.incidentId ? <Link href={`/ops/incidents/${a.incidentId}`} className="btn btn-sm btn-ghost" onClick={() => setNotificationsOpen(false)}>Open incident <Icon name="arrowRight" size={13} /></Link> : null}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </>
      ) : null}

      <Modal open={handoffOpen} onClose={() => finishHandoff(false)} label="Shift handoff">
        <div className="modal-head">
          <div>
            <span className="eyebrow">Shift handoff // 02:14 UTC</span>
            <h2>You are on call for the platform.</h2>
          </div>
          <span className="badge amber">SEV2 queue</span>
        </div>
        <div className="modal-body stack">
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.65 }}>
            Vela Systems runs a multi-region Kubernetes platform for seven product teams. The previous on-call left three things burning and a note that says “you’ll be fine.” Read the dashboard, open the queue, and fix one thing before you touch anything else.
          </p>
          <div className="handoff-list">
            <div><span className="tag">01</span><div><b>checkout-api is crashlooping in staging</b><span>Bad config. Logs have the answer.</span></div></div>
            <div><span className="tag">02</span><div><b>search-indexer cannot pull its image</b><span>The tag is wrong. The deploy says otherwise.</span></div></div>
            <div><span className="tag">03</span><div><b>payment-gateway is stuck Pending in EU</b><span>Requests bigger than the node.</span></div></div>
          </div>
          <div className="level-picker" role="radiogroup" aria-label="Experience level">
            <span className="mono-label">Where are you starting?</span>
            {[
              ['new', 'New to K8s', 'Start at Module 1 and take the long way.'],
              ['comfortable', 'Comfortable', 'I know Docker; I need the platform reps.'],
              ['breaker', 'Here to break things', 'Throw me at the incidents.'],
            ].map(([id, label, note]) => (
              <button key={id} className="level-option" data-active={level === id} onClick={() => setLevel(id)} role="radio" aria-checked={level === id}>
                <b>{label}</b><span>{note}</span>
              </button>
            ))}
          </div>
          <div className="callout">The pager is fake. The muscle memory isn’t. Nothing you break here follows you home.</div>
        </div>
        <div className="modal-foot">
          <button className="btn btn-ghost" onClick={() => finishHandoff(false)}>Clock in</button>
          <button className="btn btn-primary" onClick={() => finishHandoff(true)}>Clock in + start tour <Icon name="arrowRight" size={14} /></button>
        </div>
      </Modal>

      <Modal open={tourOpen} onClose={finishTour} label="Product tour">
        <div className="modal-head">
          <div>
            <span className="eyebrow">Product tour // {tourStep + 1}/{TOUR.length}</span>
            <h2>{TOUR[tourStep].title}</h2>
          </div>
          <button className="icon-btn" onClick={finishTour} aria-label="Close tour"><Icon name="x" /></button>
        </div>
        <div className="modal-body">
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.7 }}>{TOUR[tourStep].body}</p>
          <div className="tour-progress">{TOUR.map((_, i) => <span key={i} data-active={i <= tourStep} />)}</div>
        </div>
        <div className="modal-foot">
          <button className="btn btn-ghost" onClick={finishTour}>Skip</button>
          <div className="row" style={{ marginLeft: 'auto' }}>
            <button className="btn" onClick={() => goTour(-1)} disabled={tourStep === 0}>Back</button>
            {tourStep === TOUR.length - 1 ? <button className="btn btn-primary" onClick={finishTour}>Back to the console</button> : <button className="btn btn-primary" onClick={() => goTour(1)}>Next <Icon name="arrowRight" size={14} /></button>}
          </div>
        </div>
      </Modal>

      <Modal open={paywall.open} onClose={closePaywall} label="Upgrade to Pro">
        <div className="modal-head">
          <div>
            <span className="eyebrow">Paywall // {formatPlanLabel(plan)}</span>
            <h2>You’ve hit the edge of the free dock.</h2>
          </div>
          <span className="badge amber">Pro</span>
        </div>
        <div className="modal-body stack">
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.65 }}>You asked to open <b>{paywall.feature || 'a Pro feature'}</b>. Pro unlocks the rest of the 100-hour path and the parts of the console that make incidents interesting.</p>
          <ul className="dot-list">
            <li>66 more labs, 18 more incidents, 3 capstones, 2 practical assessments</li>
            <li>Multi-region deploy, pause, promote, abort, revision diff, rollback</li>
            <li>Full log explorer, trace waterfall, SLO burn, Recovery + DR drills</li>
            <li>All clusters, all advanced scenarios, progress export</li>
          </ul>
          <div className="paywall-price"><b>$24</b><span>/ month</span><em>or $199/year · cancel anytime</em></div>
          {!stripeConfigured ? <div className="callout warn">Stripe is not configured in this environment. “Activate demo Pro” writes a signed demo entitlement; no payment is taken and no card form is faked.</div> : null}
        </div>
        <div className="modal-foot">
          <Link href="/pricing" className="btn btn-ghost" onClick={closePaywall}>Compare plans</Link>
          <button className="btn btn-primary" onClick={() => startCheckout('pro', 'month')}>{stripeConfigured ? 'Continue to Stripe' : 'Activate demo Pro'} <Icon name="arrowRight" size={14} /></button>
        </div>
      </Modal>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} label="Reset simulation">
        <div className="modal-head">
          <div><span className="eyebrow">Destructive action</span><h2>Reset the simulated clusters?</h2></div>
          <span className="badge coral">Confirm</span>
        </div>
        <div className="modal-body">
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.65 }}>This returns every cluster, pod, log, rollout, backup, and restore point to the 02:14 UTC seed. Your lesson progress and terminal history stay. Anything you fixed will break again.</p>
        </div>
        <div className="modal-foot">
          <button className="btn" onClick={() => setResetOpen(false)}>Keep the mess</button>
          <button className="btn btn-danger" onClick={() => { resetSim(); setResetOpen(false); }}>Reset simulation</button>
        </div>
      </Modal>

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div className={`toast ${t.type}`} key={t.id}>
            <Icon name={t.type === 'error' ? 'alert' : t.type === 'warn' ? 'alert' : 'check'} size={16} />
            <div style={{ flex: 1 }}>
              <b style={{ display: 'block', fontSize: 12 }}>{t.title}</b>
              {t.message ? <span className="tiny muted" style={{ display: 'block', marginTop: 2 }}>{t.message}</span> : null}
            </div>
            <button className="copy-btn" onClick={() => dismissToast(t.id)} aria-label="Dismiss notification"><Icon name="x" size={12} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
