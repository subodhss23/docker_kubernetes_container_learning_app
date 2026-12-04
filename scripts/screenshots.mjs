import { chromium } from 'playwright-core';
const base = 'http://localhost:3014';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
await page.goto(`${base}/login`, { waitUntil: 'domcontentloaded' });
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(800);
if ((await page.locator('body').innerText()).includes('You are on call for the platform.')) {
  await page.getByRole('button', { name: 'Clock in', exact: true }).click();
  await page.waitForTimeout(500);
}
await page.evaluate(async () => { await fetch('/api/billing/demo-upgrade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: 'pro' }) }); });
const shots = [
  ['/ops', 'command-center'],
  ['/ops/incidents/inc-10', 'incident-terminal'],
  ['/ops/observability?view=logs', 'observability-logs'],
  ['/ops/deploy', 'deploy-canary'],
  ['/ops/recovery', 'recovery'],
  ['/ops/academy', 'academy'],
  ['/ops/registry', 'registry'],
  ['/ops/terminal', 'terminal'],
  ['/ops/workloads/prod-use1/checkout/checkout-api', 'workload-health'],
];
for (const [path, name] of shots) {
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: false });
  console.log('shot', name);
}
await page.goto(`${base}/ops`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
await page.screenshot({ path: 'docs/screenshots/command-center-light.png', fullPage: false });
// mobile
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
const mp = await mobile.newPage();
await mp.goto(`${base}/login`, { waitUntil: 'domcontentloaded' });
await mp.getByText('Maya Chen').first().click();
await mp.waitForURL('**/ops', { timeout: 15000 });
await mp.waitForTimeout(800);
if ((await mp.locator('body').innerText()).includes('You are on call for the platform.')) {
  await mp.getByRole('button', { name: 'Clock in', exact: true }).click();
  await mp.waitForTimeout(500);
}
await mp.screenshot({ path: 'docs/screenshots/mobile-command-center.png', fullPage: false });
console.log('shots done');
await browser.close();
