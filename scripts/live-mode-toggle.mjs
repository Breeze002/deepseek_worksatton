import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const key = (code, k, extra = {}) => page.evaluate(({ c, keyName, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: keyName, bubbles: true, ...e }));
}, { c: code, keyName: k, e: extra });
const state = () => page.evaluate(() => ({ badges: document.querySelectorAll('.dsc-notice-index').length, notices: document.querySelectorAll('.dsc-notice').length, current: window.__sessionCards.currentSessionId().slice(0, 22) }));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(1000);
  console.log('START', JSON.stringify(await state()));
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(400);
  console.log('ALT_I', JSON.stringify(await state()));
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(400);
  console.log('ALT_I_AGAIN', JSON.stringify(await state()));
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(400);
  console.log('ALT_I_ON', JSON.stringify(await state()));
  await key('Digit2', '2', { altKey: true });
  await page.waitForTimeout(1500);
  console.log('ALT_2', JSON.stringify(await state()));
} finally { await browser.close(); }
