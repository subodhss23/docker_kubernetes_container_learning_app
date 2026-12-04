let client = null;
let enabled = false;
let initializing = false;

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';

export function analyticsConfigured() {
  return Boolean(KEY);
}

export async function initAnalytics(consent = true) {
  if (typeof window === 'undefined' || !KEY || !consent || enabled || initializing) return;
  initializing = true;
  try {
    const mod = await import('posthog-js');
    const posthog = mod.default || mod;
    posthog.init(KEY, {
      api_host: HOST,
      capture_pageview: true,
      capture_pageleave: true,
      person_profiles: 'identified_only',
      autocapture: false,
      disable_session_recording: true,
      persistence: 'localStorage+cookie',
    });
    client = posthog;
    enabled = true;
  } catch {
    enabled = false;
  } finally {
    initializing = false;
  }
}

export function setAnalyticsConsent(consent) {
  if (typeof window === 'undefined') return;
  if (!consent && client) {
    try {
      client.opt_out_capturing();
    } catch {}
    enabled = false;
  }
  if (consent) initAnalytics(true);
}

export function track(event, properties = {}) {
  if (!enabled || !client) return;
  try {
    client.capture(event, properties);
  } catch {}
}
