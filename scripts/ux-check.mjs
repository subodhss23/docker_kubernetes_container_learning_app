import { chromium } from 'playwright-core';
const base = 'http://localhost:3014';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(base + '/login', { waitUntil: 'networkidle' });
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(800);
if ((await page.locator('body').innerText()).includes('You are on call for the platform.')) { await page.getByRole('button', { name: 'Clock in', exact: true }).click(); await page.waitForTimeout(600); }
// theme toggle from topbar
const before = await page.evaluate(() => document.documentElement.dataset.theme);
await page.getByRole('button', { name: 'Toggle colour theme' }).click();
await page.waitForTimeout(400);
const after = await page.evaluate(() => document.documentElement.dataset.theme);
console.log('theme', before, '->', after);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(900);
console.log('theme persisted', await page.evaluate(() => document.documentElement.dataset.theme));
// first shift checklist
console.log('shift checklist', await page.getByText('First shift').count());
// academy filters
await page.goto(base + '/ops/academy', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
const allCount = await page.locator('.module-row').count();
await page.getByRole('button', { name: 'Free', exact: true }).click();
await page.waitForTimeout(200);
const freeCount = await page.locator('.module-row').count();
console.log('academy modules all/free', allCount, freeCount);
// mobile nav
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
const mp = await mobile.newPage();
await mp.goto(base + '/login', { waitUntil: 'networkidle' });
await mp.getByText('Maya Chen').first().click();
await mp.waitForURL('**/ops', { timeout: 15000 });
await mp.waitForTimeout(800);
if ((await mp.locator('body').innerText()).includes('You are on call for the platform.')) { await mp.getByRole('button', { name: 'Clock in', exact: true }).click(); await mp.waitForTimeout(500); }
await mp.getByRole('button', { name: 'Open navigation' }).click();
await mp.waitForTimeout(250);
console.log('mobile nav visible', await mp.locator('.sidebar.open').isVisible(), 'backdrop', await mp.locator('.sidebar-backdrop').isVisible());
await mp.keyboard.press('Escape');
await mp.waitForTimeout(200);
console.log('mobile nav closed', (await mp.locator('.sidebar.open').count()) === 0);
console.log('errors', errors);
await browser.close();
