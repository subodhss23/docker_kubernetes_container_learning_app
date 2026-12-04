'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createInitialState, SIM_VERSION } from '@/lib/sim/seed';
import { reduce } from '@/lib/sim/actions';
import { evaluateChecks, allChecksPass } from '@/lib/sim/checks';
import { initAnalytics, track, setAnalyticsConsent } from '@/lib/analytics';
import { KEYS, readJSON, writeJSON, removeKey } from '@/lib/storage';

const SimContext = createContext(null);

const DEFAULT_PREFS = {
  theme: 'dark',
  density: 'comfortable',
  reducedMotion: false,
  analyticsConsent: true,
  tourComplete: false,
  onboardingComplete: false,
};

const DEFAULT_PROGRESS = {
  lessons: {},
  incidents: {},
  capstones: {},
  assessments: {},
  quizzes: {},
  reviews: {},
  postmortems: {},
  xp: 0,
  minutes: 0,
  commands: 0,
  lastActive: null,
};

function normalizeState(saved) {
  if (!saved || saved.version !== SIM_VERSION) return null;
  if (!saved.failover) saved.failover = { active: false, from: null, to: [] };
  if (!saved.networkPolicies) saved.networkPolicies = [];
  if (!saved.certificates) saved.certificates = [];
  if (!saved.auditLogs) saved.auditLogs = [];
  return saved;
}

export function SimProvider({ session, children }) {
  const router = useRouter();
  const [state, setState] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [progress, setProgress] = useState(DEFAULT_PROGRESS);
  const [history, setHistory] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [plan, setPlan] = useState(session?.plan || 'free');
  const [paywall, setPaywall] = useState({ open: false, feature: null });
  const [bootError, setBootError] = useState(null);
  const stateRef = useRef(null);

  useEffect(() => {
    try {
      const savedState = normalizeState(readJSON(KEYS.sim, null));
      const savedPrefs = { ...DEFAULT_PREFS, ...readJSON(KEYS.prefs, {}) };
      const savedProgress = { ...DEFAULT_PROGRESS, ...readJSON(KEYS.progress, {}) };
      const savedHistory = readJSON(KEYS.history, []);
      const initial = savedState || createInitialState();
      stateRef.current = initial;
      setState(initial);
      setPrefs(savedPrefs);
      setProgress(savedProgress);
      setHistory(Array.isArray(savedHistory) ? savedHistory : []);
      setHydrated(true);
    } catch (error) {
      setBootError(error?.message || 'Could not initialize the simulation.');
      const initial = createInitialState();
      stateRef.current = initial;
      setState(initial);
      setHydrated(true);
    }
  }, []);

  const apply = useCallback((action) => {
    const current = stateRef.current;
    if (!current) return current;
    const next = reduce(current, action);
    if (next !== current) {
      stateRef.current = next;
      setState(next);
    }
    return next;
  }, []);

  useEffect(() => {
    if (!hydrated) return undefined;
    const id = window.setInterval(() => {
      if (!document.hidden) apply({ type: 'TICK' });
    }, 3000);
    return () => window.clearInterval(id);
  }, [apply, hydrated]);

  useEffect(() => {
    if (!hydrated) return undefined;
    const persist = () => {
      if (stateRef.current) writeJSON(KEYS.sim, stateRef.current);
    };
    const id = window.setInterval(persist, 6000);
    window.addEventListener('pagehide', persist);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pagehide', persist);
      persist();
    };
  }, [hydrated]);

  useEffect(() => {
    if (hydrated) writeJSON(KEYS.prefs, prefs);
  }, [prefs, hydrated]);

  useEffect(() => {
    if (hydrated) writeJSON(KEYS.progress, progress);
  }, [progress, hydrated]);

  useEffect(() => {
    if (hydrated) writeJSON(KEYS.history, history.slice(-250));
  }, [history, hydrated]);

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const resolved = prefs.theme === 'system' ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : prefs.theme;
      root.dataset.theme = resolved;
    };
    applyTheme();
    root.dataset.density = prefs.density || 'comfortable';
    root.dataset.reducedMotion = prefs.reducedMotion ? 'true' : 'false';
    const media = window.matchMedia('(prefers-color-scheme: light)');
    if (prefs.theme === 'system') media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [prefs.theme, prefs.density, prefs.reducedMotion]);

  useEffect(() => {
    if (!hydrated) return;
    if (prefs.analyticsConsent) initAnalytics(true);
    else setAnalyticsConsent(false);
  }, [prefs.analyticsConsent, hydrated]);

  useEffect(() => {
    if (!hydrated) return undefined;
    const id = window.setInterval(() => {
      if (!document.hidden) {
        setProgress((p) => ({ ...p, minutes: p.minutes + 1, lastActive: new Date().toISOString() }));
      }
    }, 60000);
    return () => window.clearInterval(id);
  }, [hydrated]);

  useEffect(() => {
    setPlan(session?.plan || 'free');
  }, [session?.plan]);

  const toast = useCallback(({ title, message, type = 'success', duration = 4600 }) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((t) => [...t, { id, title, message, type }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), duration);
    return id;
  }, []);

  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const pushHistory = useCallback((line) => {
    setHistory((h) => [...h.slice(-249), line]);
    setProgress((p) => ({ ...p, commands: (p.commands || 0) + 1, lastActive: new Date().toISOString() }));
  }, []);

  const check = useCallback((checks) => evaluateChecks(stateRef.current, checks, history), [history]);
  const allPass = useCallback((checks) => allChecksPass(stateRef.current, checks, history), [history]);

  const completeLesson = useCallback(
    (id, xp = 25) => {
      setProgress((p) => {
        if (p.lessons[id]) return p;
        toast({ title: 'Lab passed', message: `+${xp} XP. ${id} is in the log.`, type: 'success' });
        track('lesson_completed', { lesson_id: id, xp });
        return { ...p, xp: p.xp + xp, lessons: { ...p.lessons, [id]: { completedAt: new Date().toISOString(), xp } }, lastActive: new Date().toISOString() };
      });
    },
    [toast]
  );

  const completeIncident = useCallback(
    (id, xp = 75) => {
      setProgress((p) => {
        if (p.incidents[id]) return p;
        toast({ title: 'Incident resolved', message: `+${xp} XP. Write the postmortem while it is fresh.`, type: 'success' });
        track('incident_completed', { incident_id: id, xp });
        return { ...p, xp: p.xp + xp, incidents: { ...p.incidents, [id]: { completedAt: new Date().toISOString(), xp } }, lastActive: new Date().toISOString() };
      });
    },
    [toast]
  );

  const completeExtra = useCallback(
    (id, type, xp = 250) => {
      setProgress((p) => {
        const bucket = type === 'capstone' ? 'capstones' : 'assessments';
        if (p[bucket][id]) return p;
        toast({ title: type === 'capstone' ? 'Capstone passed' : 'Assessment passed', message: `+${xp} XP.`, type: 'success' });
        track(`${type}_completed`, { id, xp });
        return { ...p, xp: p.xp + xp, [bucket]: { ...p[bucket], [id]: { completedAt: new Date().toISOString(), xp } }, lastActive: new Date().toISOString() };
      });
    },
    [toast]
  );

  const saveQuiz = useCallback((lessonId, answer, correct) => {
    setProgress((p) => ({ ...p, quizzes: { ...p.quizzes, [lessonId]: { answer, correct, at: new Date().toISOString() } } }));
    track('quiz_answered', { lesson_id: lessonId, correct });
  }, []);

  const recordReview = useCallback((drillId, correct) => {
    setProgress((p) => {
      const previous = p.reviews?.[drillId];
      const next = { ...p.reviews, [drillId]: { correct, at: new Date().toISOString(), attempts: (previous?.attempts || 0) + 1 } };
      const xp = correct ? 10 : 0;
      if (correct && !previous?.correct) toast({ title: 'Drill passed', message: '+10 XP. Spaced review is how it sticks.', type: 'success' });
      return { ...p, reviews: next, xp: p.xp + xp, lastActive: new Date().toISOString() };
    });
    track('review_answered', { drill_id: drillId, correct });
  }, [toast]);

  const savePostmortem = useCallback((incidentId, data) => {
    setProgress((p) => ({ ...p, postmortems: { ...p.postmortems, [incidentId]: { ...data, updatedAt: new Date().toISOString() } } }));
    toast({ title: 'Postmortem saved', message: 'Stored locally. Export it before you clear site data.', type: 'success' });
    track('postmortem_saved', { incident_id: incidentId });
  }, [toast]);

  const setPref = useCallback((key, value) => {
    setPrefs((p) => ({ ...p, [key]: value }));
    track('settings_changed', { setting: key });
  }, []);

  const showPaywall = useCallback((feature) => {
    setPaywall({ open: true, feature });
    track('paywall_viewed', { feature });
  }, []);

  const closePaywall = useCallback(() => setPaywall({ open: false, feature: null }), []);

  const upgradeDemo = useCallback(
    async (targetPlan = 'pro') => {
      try {
        const res = await fetch('/api/billing/demo-upgrade', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ plan: targetPlan }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upgrade failed.');
        setPlan(targetPlan);
        setPaywall({ open: false, feature: null });
        toast({ title: 'Demo Pro activated', message: 'No payment was taken. The full console is unlocked in this browser session.', type: 'info', duration: 6500 });
        track('plan_activated', { plan: targetPlan, demo: true });
        router.refresh();
        return true;
      } catch (error) {
        toast({ title: 'Could not activate', message: error.message, type: 'error' });
        return false;
      }
    },
    [router, toast]
  );

  const resetSim = useCallback(() => {
    const fresh = createInitialState();
    stateRef.current = fresh;
    setState(fresh);
    writeJSON(KEYS.sim, fresh);
    toast({ title: 'Simulation reset', message: 'The clusters are back to the 02:14 UTC seed. Your progress is untouched.', type: 'warn' });
  }, [toast]);

  const resetProgress = useCallback(() => {
    setProgress(DEFAULT_PROGRESS);
    setHistory([]);
    removeKey(KEYS.progress);
    removeKey(KEYS.history);
    toast({ title: 'Progress reset', message: 'XP, lesson history, and terminal history cleared.', type: 'warn' });
  }, [toast]);

  const signOut = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  }, []);

  const value = useMemo(
    () => ({
      session,
      plan,
      isPro: plan === 'pro' || plan === 'team',
      state,
      hydrated,
      bootError,
      apply,
      history,
      pushHistory,
      prefs,
      setPref,
      progress,
      completeLesson,
      completeIncident,
      completeExtra,
      saveQuiz,
      recordReview,
      savePostmortem,
      check,
      allPass,
      toast,
      toasts,
      dismissToast,
      paywall,
      showPaywall,
      closePaywall,
      upgradeDemo,
      resetSim,
      resetProgress,
      signOut,
      track: (event, props) => track(event, props),
    }),
    [session, plan, state, hydrated, bootError, apply, history, pushHistory, prefs, setPref, progress, completeLesson, completeIncident, completeExtra, saveQuiz, recordReview, savePostmortem, check, allPass, toast, toasts, dismissToast, paywall, showPaywall, closePaywall, upgradeDemo, resetSim, resetProgress, signOut]
  );

  if (!hydrated) {
    return (
      <div className="boot-screen">
        <div className="boot-mark">
          <i /><i /><i />
        </div>
        <div className="boot-copy">
          <span className="eyebrow">STEVEDORE / CONTROL PLANE</span>
          <h1>Restoring cluster state…</h1>
          <p>Reading the last shift from local storage. No database, no waiting on a network call.</p>
        </div>
        <div className="boot-bar"><i /></div>
      </div>
    );
  }

  return (
    <SimContext.Provider value={value}>
      {bootError ? <div className="boot-error">Simulation recovered from an error: {bootError}</div> : null}
      {children}
    </SimContext.Provider>
  );
}

export function useSim() {
  const ctx = useContext(SimContext);
  if (!ctx) throw new Error('useSim must be used inside SimProvider');
  return ctx;
}
