import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const axeSource = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const base = 'http://localhost:3014';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
async function audit(name) {
  await page.waitForTimeout(700);
  await page.evaluate(axeSource);
  const result = await page.evaluate(async () => {
    return await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
  });
  const summary = result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) }));
  console.log(`\n== ${name} ==`);
  if (!summary.length) console.log('no violations');
  for (const v of summary) console.log(`${v.impact} ${v.id} (${v.nodes}) ${v.help} :: ${v.targets.slice(0, 3).join(' | ')}`);
}
await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
await audit('login');
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(800);
if ((await page.locator('body').innerText()).includes('You are on call for the platform.')) {
  await page.getByRole('button', { name: 'Clock in', exact: true }).click();
  await page.waitForTimeout(600);
}
await audit('command-center');
for (const [path, name] of [['/ops/incidents/inc-01','incident'],['/ops/clusters','clusters'],['/ops/workloads','workloads'],['/ops/registry','registry'],['/ops/observability?view=logs','logs'],['/ops/terminal','terminal'],['/ops/academy','academy'],['/ops/settings','settings'],['/pricing','pricing']]) {
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  await audit(name);
}
// pro pages
await page.evaluate(async () => { await fetch('/api/billing/demo-upgrade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: 'pro' }) }); });
for (const [path, name] of [['/ops/deploy','deploy'],['/ops/recovery','recovery']]) {
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  await audit(name);
}
await browser.close();
