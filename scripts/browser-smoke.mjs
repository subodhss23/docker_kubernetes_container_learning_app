import { chromium } from 'playwright-core';

const base = 'http://localhost:3014';
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
});
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

async function go(path, waitText) {
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  if (waitText) {
    await page.waitForTimeout(900);
    const body = await page.locator('body').innerText();
    if (!body.toLowerCase().includes(waitText.toLowerCase())) {
      console.log('BODY', body.slice(0, 1200));
      throw new Error(`Missing "${waitText}" on ${path}`);
    }
  }
  const body = await page.locator('body').innerText();
  if (body.includes('Application error') || body.includes('Unhandled Runtime Error')) throw new Error(`Runtime error on ${path}`);
  console.log(`OK ${path}`);
}

await go('/login', 'Clock in');
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(1600);
await page.screenshot({ path: '/tmp/stevedore-command.png', fullPage: false });
console.log('OK signed in');

const pages = [
  ['/ops', 'Command Center'],
  ['/ops/incidents', 'Incidents'],
  ['/ops/incidents/inc-01', 'The One-Pod Fire'],
  ['/ops/clusters', 'Clusters'],
  ['/ops/clusters/prod-use1', 'N. Virginia'],
  ['/ops/workloads', 'Workloads'],
  ['/ops/workloads/prod-use1/checkout/checkout-api', 'checkout-api'],
  ['/ops/registry', 'Registry'],
  ['/ops/observability', 'Observability'],
  ['/ops/terminal', 'Terminal'],
  ['/ops/academy', 'Academy'],
  ['/ops/academy/m1', 'Container Fundamentals'],
  ['/ops/academy/m1/m1-l1', 'What a container actually is'],
  ['/ops/settings', 'Settings'],
];
for (const [path, text] of pages) await go(path, text);

// Upgrade through the browser's own cookie jar, then test Pro pages.
const upgrade = await page.evaluate(async () => {
  const r = await fetch('/api/billing/demo-upgrade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: 'pro' }) });
  return { status: r.status, body: await r.json() };
});
console.log('upgrade', upgrade.status);
for (const [path, text] of [['/ops/deploy', 'Release target'], ['/ops/recovery', 'Coverage matrix'], ['/ops/academy/cap-1', 'First Ship']]) {
  await go(path, text);
}
await page.goto(`${base}/ops/terminal`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.screenshot({ path: '/tmp/stevedore-terminal.png', fullPage: false });
await page.goto(`${base}/ops/workloads/prod-use1/checkout/checkout-api`, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.screenshot({ path: '/tmp/stevedore-workload.png', fullPage: false });

console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
if (errors.length) process.exitCode = 1;
