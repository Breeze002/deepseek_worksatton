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
const state = () => page.evaluate(() => ({
  stack: document.querySelector('.dsc-notice-stack') !== null,
  floating: document.querySelectorAll('.dsc-notice-stack .dsc-notice').length,
  half: document.querySelectorAll('.dsc-mp-notices .dsc-notice').length,
  cover: document.querySelector('.dsc-member-panel') !== null,
  board: document.querySelector('.dsc-root') !== null,
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2200);
  console.log('COVER', JSON.stringify(await state()));
  await page.evaluate(() => document.querySelector('.dsc-mp-switch')?.click());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: '/home/antbit/huifeng.yan/dsh-session-cards/scripts/out-original.png' });
  console.log('ORIGINAL', JSON.stringify(await state()), JSON.stringify(await page.evaluate(() => {
    const root = document.querySelector('.dsc-root');
    const anchor = document.querySelector('.dsc-reading-anchor');
    return {
      current: window.__sessionCards.currentSessionId()?.slice(0, 22),
      rootTop: root === null ? null : Math.round(root.getBoundingClientRect().top),
      rootW: root === null ? null : Math.round(root.getBoundingClientRect().width),
      anchor: anchor !== null,
      title: document.title,
    };
  })));
  await key('Digit0', '0', { altKey: true });
  await page.waitForTimeout(2000);
  console.log('BOARD', JSON.stringify(await state()));
} finally { await browser.close(); }
