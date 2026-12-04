import { chromium } from 'playwright-core';
const base = 'http://localhost:3014';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
await page.goto(`${base}/login`, { waitUntil: 'networkidle' });
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(800);
if ((await page.locator('body').innerText()).includes('You are on call for the platform.')) {
  await page.getByRole('button', { name: 'Clock in', exact: true }).click();
  await page.waitForTimeout(500);
}
await page.goto(`${base}/ops/incidents/inc-01`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
await page.locator('.xterm-screen').click();
await page.keyboard.type('kubectl -n checkout set env deployment/checkout-api CHECKOUT_MODE=strict');
await page.keyboard.press('Enter');
await page.waitForTimeout(1600);
const term = await page.locator('.xterm-rows').innerText();
console.log('TERM\n', term.slice(-900));
const checks = await page.locator('.check-row').allInnerTexts();
console.log('CHECKS', JSON.stringify(checks, null, 2));
const resolve = page.getByRole('button', { name: /^Resolve$/ });
console.log('resolve disabled?', await resolve.isDisabled());
if (!(await resolve.isDisabled())) {
  await resolve.click();
  await page.waitForTimeout(900);
  console.log('modal', (await page.locator('.modal').innerText()).slice(0, 400));
}
await page.screenshot({ path: '/tmp/sd-incident-fixed.png' });
console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
