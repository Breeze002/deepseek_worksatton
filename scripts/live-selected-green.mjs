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
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(600);
  console.log(JSON.stringify(await page.evaluate(() => {
    const selected = document.querySelector('.dsc-notice.is-selected');
    const badge = document.querySelector('.dsc-notice-index');
    return {
      notices: document.querySelectorAll('.dsc-notice').length,
      selected: selected === null ? null : { outline: getComputedStyle(selected).outlineColor, bg: getComputedStyle(selected).backgroundColor },
      badge: badge === null ? null : getComputedStyle(badge).backgroundColor,
    };
  }), null, 1));
  await key('KeyI', 'i', { altKey: true });
} finally { await browser.close(); }
