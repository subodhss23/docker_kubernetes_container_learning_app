const base = process.env.SMOKE_BASE || 'http://localhost:3014';
const checks = [];
async function get(path, opts = {}) {
  const res = await fetch(base + path, opts);
  const text = await res.text();
  checks.push({ path, status: res.status, ok: res.ok, bytes: text.length });
  return { res, text };
}
const health = await get('/api/health');
const home = await get('/');
const login = await get('/login');
const pricing = await get('/pricing');
const demo = await fetch(base + '/api/auth/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identity: 'demo-maya' }) });
const cookie = demo.headers.get('set-cookie')?.split(';')[0];
const ops = await get('/ops', { headers: { cookie } });
const incidents = await get('/ops/incidents', { headers: { cookie } });
const terminal = await get('/ops/terminal', { headers: { cookie } });
const academy = await get('/ops/academy', { headers: { cookie } });
for (const c of checks) console.log(`${c.ok ? 'OK' : 'FAIL'} ${c.status} ${c.path} ${c.bytes}b`);
if (!checks.every((c) => c.ok) || !cookie || !health.text.includes('"ok":true') || !home.text.includes('STEVEDORE')) {
  console.error('Smoke failed.');
  process.exit(1);
}
console.log('Smoke passed.');
