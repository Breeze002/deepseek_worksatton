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
  const composer = await page.$('[data-composer-input]');
  await composer?.click();
  await composer?.type('/', { delay: 40 });
  await page.waitForTimeout(1200);
  const list = await page.evaluate(() => [...document.querySelectorAll('body *')]
    .filter((node) => node.children.length === 0 && /^\/[a-z-]+$/.test((node.textContent ?? '').trim()))
    .map((node) => (node.textContent ?? '').trim())
    .slice(0, 20));
  console.log('COMMANDS', JSON.stringify(list));
  console.log('HAS CLEAR', list.some((name) => name === '/clear'));
} finally { await browser.close(); }
