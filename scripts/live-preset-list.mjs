import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? '') === 'New session');
    button?.click();
  });
  await page.waitForTimeout(2500);
  await page.click('button[title="Choose the agent preset for your new task"]');
  await page.waitForTimeout(1200);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"],[role="option"],[role="dialog"] button')]
    .map((node) => (node.textContent ?? '').trim())
    .filter((text) => text.length > 0)
    .slice(0, 20));
  console.log('MENU_ITEMS', JSON.stringify(items));
} finally { await browser.close(); }
