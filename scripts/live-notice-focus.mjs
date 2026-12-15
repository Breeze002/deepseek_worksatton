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
  await page.waitForTimeout(8000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  const state = await page.evaluate(() => {
    const count = document.querySelectorAll('.dsc-mp-notices .dsc-notice').length;
    document.activeElement?.blur?.();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyI', key: 'i', altKey: true, bubbles: true }));
    const afterFocus = document.activeElement?.className ?? 'none';
    const focusedSession = document.activeElement?.getAttribute('data-notice-session') ?? '';
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true }));
    const afterRight = document.activeElement?.getAttribute('data-notice-session') ?? '';
    const closeButtons = document.querySelectorAll('.dsc-notice-close').length;
    const done = document.querySelectorAll('.dsc-notice.is-done').length;
    const focusedClass = document.activeElement?.className ?? '';
    return { count, afterFocus, focusedSession, afterRight, closeButtons };
  });
  console.log(JSON.stringify(state));
} finally { await browser.close(); }
