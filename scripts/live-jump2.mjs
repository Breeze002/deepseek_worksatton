import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
const state = () => page.evaluate(() => ({
  board: document.querySelector('.dsc-root') !== null,
  conversation: document.querySelector('.dsc-reading-anchor') !== null,
  panels: document.querySelectorAll('.dsc-member-panel').length,
  current: (window.__sessionCards?.currentSessionId?.() ?? '').slice(0, 20),
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  console.log('BEFORE', JSON.stringify(await state()));
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].filter((n) => !n.textContent.includes('Group chat'));
    (rows[1] ?? rows[0])?.querySelector('.dsc-row-main')?.click();
  });
  for (const ms of [300, 800, 1500, 2500]) {
    await page.waitForTimeout(ms === 300 ? 300 : ms - 300);
    console.log(`T+${ms}`, JSON.stringify(await state()));
  }
} finally { await browser.close(); }
