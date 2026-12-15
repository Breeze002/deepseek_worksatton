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
  const state = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('.dsc-notice')];
    if (buttons.length === 0) return { notices: 0 };
    buttons[0].focus();
    const first = document.activeElement?.getAttribute('data-notice-session') ?? '';
    buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true }));
    const second = document.activeElement?.getAttribute('data-notice-session') ?? '';
    return { notices: buttons.length, first, second };
  });
  console.log('ARROWS', JSON.stringify(state));
  const before = await page.evaluate(() => window.__sessionCards.currentSessionId());
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', key: 'n', altKey: true, bubbles: true })));
  await page.waitForTimeout(1200);
  const after = await page.evaluate(() => window.__sessionCards.currentSessionId());
  console.log('ALT_N', before === after ? 'no longer switches ✓' : 'still switches ✗');
} finally { await browser.close(); }
