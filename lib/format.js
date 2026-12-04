export function fmtNum(n, digits = 0) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function fmtPct(n, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return `${(n * 100).toFixed(digits)}%`;
}

export function fmtBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = bytes;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(v >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function fmtDuration(ms) {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const m = Math.floor(ms / 60000);
  const s = Math.round((ms % 60000) / 1000);
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export function relTime(iso, now = Date.now()) {
  if (!iso) return '—';
  const t = typeof iso === 'number' ? iso : new Date(iso).getTime();
  const d = Math.max(0, now - t);
  if (d < 10000) return 'just now';
  if (d < 60000) return `${Math.floor(d / 1000)}s ago`;
  if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
  return `${Math.floor(d / 86400000)}d ago`;
}

export function clockUTC(date = new Date()) {
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' });
}

export function dateUTC(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function shortDigest(digest) {
  return digest ? digest.replace('sha256:', '').slice(0, 12) : '—';
}

export function titleCase(s) {
  return String(s || '')
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function sum(arr, fn = (x) => x) {
  return arr.reduce((a, x) => a + (fn(x) || 0), 0);
}

export function groupBy(arr, fn) {
  return arr.reduce((acc, item) => {
    const key = fn(item);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
}

export function sevLabel(s) {
  return { 1: 'SEV1', 2: 'SEV2', 3: 'SEV3', 4: 'SEV4' }[s] || 'SEV?';
}

export function statusClass(status) {
  const s = String(status || '').toLowerCase();
  if (['healthy', 'running', 'ready', 'succeeded', 'available', 'resolved', 'passed', 'ok', 'active'].includes(s)) return 'healthy';
  if (['degraded', 'pending', 'warning', 'progressing', 'paused', 'partial', 'medium'].includes(s)) return 'degraded';
  if (['critical', 'failed', 'crashloopbackoff', 'error', 'evicted', 'oomkilled', 'notready', 'high'].includes(s)) return 'critical';
  if (['info', 'scheduled', 'info', 'low'].includes(s)) return 'info';
  return 'neutral';
}

export function planLabel(plan) {
  if (plan === 'pro') return 'Operator';
  if (plan === 'team') return 'Platform Team';
  return 'Apprentice';
}
