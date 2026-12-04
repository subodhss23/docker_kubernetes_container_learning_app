import { chromium } from 'playwright-core';
const base = 'http://localhost:3014';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
await page.goto(base + '/login', { waitUntil: 'networkidle' });
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(800);
if ((await page.locator('body').innerText()).includes('You are on call for the platform.')) { await page.getByRole('button', { name: 'Clock in', exact: true }).click(); await page.waitForTimeout(500); }
await page.evaluate(async () => { await fetch('/api/billing/demo-upgrade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan: 'pro' }) }); });
// Review deck
await page.goto(base + '/ops/academy/review', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
console.log('review page', (await page.locator('body').innerText()).includes('Drill deck'));
await page.getByRole('button', { name: /Start due drills/ }).click();
await page.waitForTimeout(300);
await page.locator('.quiz-option').first().click();
await page.getByRole('button', { name: 'Check answer' }).click();
await page.waitForTimeout(300);
console.log('review feedback', (await page.locator('body').innerText()).includes('Correct') || (await page.locator('body').innerText()).includes('Not quite'));
// Postmortem
await page.goto(base + '/ops/incidents/inc-01/postmortem', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
console.log('postmortem page', (await page.locator('body').innerText()).includes('Write it down'));
await page.getByRole('button', { name: /Save draft/ }).click();
await page.waitForTimeout(500);
console.log('postmortem saved', (await page.locator('body').innerText()).includes('saved'));
// Game day
await page.goto(base + '/ops/game-day', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
console.log('game day page', (await page.locator('body').innerText()).includes('Choose an experiment'));
await page.getByRole('button', { name: /Run Game Day/ }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Run experiment' }).click();
await page.waitForTimeout(700);
console.log('game day history', (await page.locator('body').innerText()).includes('pod-kill'), (await page.locator('body').innerText()).includes('Running'));
await page.screenshot({ path: 'docs/screenshots/game-day.png' });
await page.goto(base + '/ops/incidents/inc-01/postmortem', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.screenshot({ path: 'docs/screenshots/postmortem.png' });
await page.goto(base + '/ops/academy/review', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.screenshot({ path: 'docs/screenshots/review-deck.png' });
console.log('errors', errors);
await browser.close();
