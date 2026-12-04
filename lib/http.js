const buckets = new Map();

export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const allowed = new Set([new URL(request.url).origin]);
    if (process.env.NEXT_PUBLIC_APP_URL) allowed.add(new URL(process.env.NEXT_PUBLIC_APP_URL).origin);
    allowed.add('http://localhost:3014');
    allowed.add('http://127.0.0.1:3014');
    return allowed.has(new URL(origin).origin);
  } catch {
    return false;
  }
}

export function rateLimit(key, limit = 20, windowMs = 60_000) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, remaining: limit - 1, reset: now + windowMs };
  }
  current.count += 1;
  return { ok: current.count <= limit, remaining: Math.max(0, limit - current.count), reset: current.reset };
}

export function clientKey(request, scope) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local';
  return `${scope}:${ip}`;
}

export function forbidden(message = 'This action is not available in the current configuration.') {
  return Response.json({ error: message }, { status: 403 });
}

export function tooMany(reset) {
  return Response.json({ error: 'Too many attempts. Try again in a minute.' }, { status: 429, headers: { 'retry-after': String(Math.max(1, Math.ceil((reset - Date.now()) / 1000))) } });
}
