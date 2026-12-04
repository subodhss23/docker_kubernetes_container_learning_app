import { chromium } from 'playwright-core';
import { LESSONS, MODULES, CAPSTONES, ASSESSMENTS, EXTRA_CONTENT } from '../lib/content/catalog.js';

const base = 'http://localhost:3014';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
const failed = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });

async function visit(path, text) {
  const res = await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(text ? 450 : 250);
  const body = await page.locator('body').innerText();
  if (body.includes('Application error') || body.includes('Something broke outside the simulation') || body.includes('Unhandled Runtime Error')) {
    errors.push(`RUNTIME ${path}`);
    console.log('RUNTIME', path, body.slice(0, 300));
  }
  if (text && !body.toLowerCase().includes(text.toLowerCase())) {
    errors.push(`TEXT ${path}: missing ${text}`);
    console.log('MISSING', path, text, body.slice(0, 200));
  }
  return res?.status();
}

await visit('/login', 'Clock in');
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(900);
if ((await page.locator('body').innerText()).includes('You are on call for the platform.')) {
  await page.getByRole('button', { name: 'Clock in', exact: true }).click();
  await page.waitForTimeout(700);
}
const upgrade = await page.evaluate(async () => (await (await fetch('/api/billing/demo-upgrade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: 'pro' }) })).json()));
console.log('upgrade', upgrade.plan);

const routes = [
  ['/ops', 'Command Center'],
  ['/ops/incidents', 'Incidents'],
  ['/ops/clusters', 'Clusters'],
  ['/ops/workloads', 'Workloads'],
  ['/ops/deploy', 'Release target'],
  ['/ops/registry', 'Registry'],
  ['/ops/observability', 'Observability'],
  ['/ops/observability?view=logs', 'Log explorer'],
  ['/ops/recovery', 'Recovery'],
  ['/ops/terminal', 'Terminal'],
  ['/ops/academy', 'Academy'],
  ['/ops/academy/review', 'Drill deck'],
  ['/ops/game-day', 'Choose an experiment'],
  ['/ops/postmortems', 'Postmortems'],
  ['/ops/incidents/inc-01/postmortem', 'Write it down'],
  ['/ops/settings', 'Settings'],
  ['/ops/clusters/prod-use1', 'N. Virginia'],
  ['/ops/clusters/edge-gru', 'São Paulo'],
  ['/ops/workloads/prod-use1/checkout/checkout-api', 'checkout-api'],
  ['/billing/success', 'No checkout session'],
];
for (const [p, t] of routes) await visit(p, t);

for (const i of Array.from({ length: 20 }, (_, n) => `inc-${String(n + 1).padStart(2, '0')}`)) {
  await visit(`/ops/incidents/${i}`, '');
}
for (const l of LESSONS) {
  await visit(`/ops/academy/${l.moduleId}/${l.id}`, l.title);
}
for (const m of MODULES) await visit(`/ops/academy/${m.id}`, m.title);
for (const x of EXTRA_CONTENT) await visit(`/ops/academy/${x.id}`, x.title);

// Mobile + light
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
const mp = await mobile.newPage();
await mp.goto(`${base}/login`, { waitUntil: 'domcontentloaded' });
await mp.getByText('Maya Chen').first().click();
await mp.waitForURL('**/ops', { timeout: 15000 });
await mp.waitForTimeout(900);
if ((await mp.locator('body').innerText()).includes('You are on call for the platform.')) {
  await mp.getByRole('button', { name: 'Clock in', exact: true }).click();
  await mp.waitForTimeout(700);
}
await mp.screenshot({ path: '/tmp/sd-mobile.png', fullPage: false });
await mp.goto(`${base}/ops/terminal`, { waitUntil: 'domcontentloaded' });
await mp.waitForTimeout(900);
await mp.screenshot({ path: '/tmp/sd-mobile-terminal.png', fullPage: false });
await mp.goto(`${base}/ops`, { waitUntil: 'domcontentloaded' });
await mp.waitForTimeout(800);
await mp.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
await mp.screenshot({ path: '/tmp/sd-light.png', fullPage: false });

console.log('ERRORS', JSON.stringify([...new Set(errors)].slice(0, 30), null, 2));
console.log('FAILED', JSON.stringify([...new Set(failed)].slice(0, 30), null, 2));
console.log('COUNTS', LESSONS.length, EXTRA_CONTENT.length);
await browser.close();
if (errors.length) process.exitCode = 1;
