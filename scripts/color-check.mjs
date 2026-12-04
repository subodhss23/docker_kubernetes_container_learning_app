import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const page = await browser.newPage();
await page.goto('http://localhost:3014/login', { waitUntil: 'networkidle' });
await page.getByText('Maya Chen').first().click();
await page.waitForURL('**/ops', { timeout: 15000 });
await page.waitForTimeout(800);
if ((await page.locator('body').innerText()).includes('You are on call for the platform.')) { await page.getByRole('button', { name: 'Clock in', exact: true }).click(); await page.waitForTimeout(500); }
await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
console.log(await page.evaluate(() => {
  const b = document.querySelector('.btn-primary');
  const root = getComputedStyle(document.documentElement);
  return { bg: getComputedStyle(b).backgroundColor, color: getComputedStyle(b).color, lime: root.getPropertyValue('--lime'), limeInk: root.getPropertyValue('--lime-ink'), theme: document.documentElement.dataset.theme };
}));
await browser.close();
