import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const axeSource = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const base = 'http://localhost:3014';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto(base + '/login', { waitUntil: 'networkidle' });
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(800);
if ((await page.locator('body').innerText()).includes('You are on call for the platform.')) { await page.getByRole('button', { name: 'Clock in', exact: true }).click(); await page.waitForTimeout(500); }
await page.evaluate(async () => { await fetch('/api/billing/demo-upgrade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: 'pro' }) }); });
const routes = [['/ops','dashboard'],['/ops/incidents','incidents'],['/ops/incidents/inc-01','incident'],['/ops/clusters','clusters'],['/ops/clusters/prod-use1','cluster'],['/ops/workloads','workloads'],['/ops/workloads/prod-use1/checkout/checkout-api','workload'],['/ops/deploy','deploy'],['/ops/registry','registry'],['/ops/observability','metrics'],['/ops/observability?view=logs','logs'],['/ops/observability?view=traces','traces'],['/ops/observability?view=slo','slo'],['/ops/recovery','recovery'],['/ops/terminal','terminal'],['/ops/academy','academy'],['/ops/academy/m1','module'],['/ops/academy/m1/m1-l1','lesson'],['/ops/settings','settings'],['/pricing','pricing'],['/','landing']];
let total = 0;
for (const [path,name] of routes) {
  await page.goto(base + path, { waitUntil: 'networkidle' });
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  await page.waitForTimeout(450);
  await page.evaluate(axeSource);
  const r = await page.evaluate(async () => await window.axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } }));
  if (r.violations.length) {
    total += r.violations.reduce((a,v)=>a+v.nodes.length,0);
    console.log('FAIL', name, r.violations[0].nodes.length);
    for (const n of r.violations[0].nodes.slice(0,5)) console.log('  ', n.target.join(' '));
  } else console.log('OK', name);
}
console.log('total contrast nodes', total);
await browser.close();
