export function readJSON(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota is a real browser failure. The app keeps running in memory.
  }
}

export function removeKey(key) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {}
}

export const KEYS = {
  sim: 'stevedore:v1:sim',
  prefs: 'stevedore:v1:prefs',
  progress: 'stevedore:v1:progress',
  history: 'stevedore:v1:history',
};
