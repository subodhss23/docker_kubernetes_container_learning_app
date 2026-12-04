import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const axeSource = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const base = 'http://localhost:3014';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
async function run(page, name) {
  await page.waitForTimeout(600);
  await page.evaluate(axeSource);
  const r = await page.evaluate(async () => await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
  console.log(`\n== ${name} ==`);
  if (!r.violations.length) console.log('no violations');
  for (const v of r.violations) console.log(v.impact, v.id, v.nodes.length, v.help);
}
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
for (const [path, name] of [['/','landing'],['/pricing','pricing'],['/login','login']]) {
  await page.goto(base + path, { waitUntil: 'networkidle' });
  await run(page, name);
}
await page.goto(base + '/login', { waitUntil: 'networkidle' });
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(800);
if ((await page.locator('body').innerText()).includes('You are on call for the platform.')) { await page.getByRole('button', { name: 'Clock in', exact: true }).click(); await page.waitForTimeout(500); }
await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
await run(page, 'command-center-light');
await page.goto(base + '/ops/incidents/inc-01', { waitUntil: 'networkidle' });
await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
await run(page, 'incident-light');
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
const mp = await mobile.newPage();
await mp.goto(base + '/login', { waitUntil: 'networkidle' });
await mp.getByText('Maya Chen').first().click();
await mp.waitForURL('**/ops', { timeout: 15000 });
await mp.waitForTimeout(800);
if ((await mp.locator('body').innerText()).includes('You are on call for the platform.')) { await mp.getByRole('button', { name: 'Clock in', exact: true }).click(); await mp.waitForTimeout(500); }
await run(mp, 'mobile-command-center');
await mp.goto(base + '/ops/terminal', { waitUntil: 'networkidle' });
await run(mp, 'mobile-terminal');
await browser.close();
