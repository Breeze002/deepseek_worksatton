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
const snap = () => page.evaluate(() => ({
  board: document.querySelector('.dsc-root') !== null,
  conversation: document.querySelector('.dsc-reading-anchor') !== null,
  rows: document.querySelectorAll('.dsc-row').length,
  current: window.__sessionCards?.currentSessionId?.() ?? null,
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await press('Digit0', '0', { altKey: true });
  await page.waitForTimeout(2000);
  const onBoard = await snap();
  const clicked = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.dsc-row')].find((node) => !node.textContent.includes('Group chat'));
    row?.querySelector('.dsc-row-main')?.click();
    return row === undefined ? 'none' : (row.textContent ?? '').trim().slice(0, 12);
  });
  await page.waitForTimeout(2500);
  const after = await snap();
  console.log('BOARD', JSON.stringify(onBoard));
  console.log('CLICKED', JSON.stringify(clicked));
  console.log('AFTER', JSON.stringify(after));
  console.log('VERDICT', after.board === false && after.conversation === true ? 'clicking a row shows the conversation ✓' : 'still on the board ✗');
} finally { await browser.close(); }
