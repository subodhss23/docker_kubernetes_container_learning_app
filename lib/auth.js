import 'server-only';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const SESSION_COOKIE = 'stevedore_session';
export const SESSION_DAYS = 7;

export const DEMO_USERS = [
  {
    sub: 'demo-maya',
    name: 'Maya Chen',
    email: 'maya.chen@vela.systems',
    picture: null,
    role: 'SRE II',
    team: 'Platform',
    color: '#C8F169',
    provider: 'demo',
  },
  {
    sub: 'demo-sam',
    name: 'Sam Rivera',
    email: 'sam.rivera@vela.systems',
    picture: null,
    role: 'Platform Engineer',
    team: 'Platform',
    color: '#7CC7E8',
    provider: 'demo',
  },
];

function secret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === 'production' && appUrl().startsWith('https://')) {
    throw new Error('AUTH_SECRET is required for an HTTPS production deployment.');
  }
  return 'stevedore-dev-secret-do-not-use-in-production';
}

function b64url(value) {
  return Buffer.from(value).toString('base64url');
}

function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function encodeSession(session) {
  const body = b64url(JSON.stringify(session));
  return `${body}.${sign(body)}`;
}

export function decodeSession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const idx = token.lastIndexOf('.');
  const body = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = sign(body);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const session = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!session?.sub || !session?.exp) return null;
    if (session.exp < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

export async function getSession() {
  const jar = await cookies();
  return decodeSession(jar.get(SESSION_COOKIE)?.value);
}

export async function setSession(identity, plan = 'free') {
  const now = Date.now();
  const session = {
    ...identity,
    plan,
    provider: identity.provider || 'google',
    iat: now,
    exp: now + SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
  const jar = await cookies();
  jar.set(SESSION_COOKIE, encodeSession(session), {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookie(),
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return session;
}

export async function updatePlan(plan) {
  const session = await getSession();
  if (!session) return null;
  return setSession(session, plan);
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export function isPro(session) {
  return session?.plan === 'pro' || session?.plan === 'team';
}

export function planLabel(plan) {
  if (plan === 'pro') return 'Operator';
  if (plan === 'team') return 'Platform Team';
  return 'Apprentice';
}

export function requireSession() {
  return getSession().then((session) => {
    if (!session) redirect('/login?next=/ops');
    return session;
  });
}

export function isGoogleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3014';
}

export function secureCookie() {
  return appUrl().startsWith('https://') || (process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === 'true');
}
