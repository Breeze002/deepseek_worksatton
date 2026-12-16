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
  // open the C906 member session: find its alias in the cover after Alt+1
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const opened = await page.evaluate(() => {
    const groups = window.__sessionCards.groups();
    let c906 = null;
    for (const g of groups) for (const m of g.members ?? []) if (m.alias === 'C906部分主管') c906 = m.sessionId;
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').includes('C906部分主管'));
    row?.querySelector('.dsc-row-main')?.click();
    return c906;
  });
  await page.waitForTimeout(2500);
  const before = await page.evaluate(() => window.__sessionCards.currentSessionId());
  await key('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({ current: window.__sessionCards.currentSessionId(), anchor: document.querySelector('.dsc-reading-anchor') !== null }));
  console.log('C906', opened?.slice(0, 22), 'BEFORE', before?.slice(0, 22), 'AFTER', JSON.stringify(after).slice(0, 90));
  console.log('VERDICT', before === opened && after.current !== opened ? 'Alt+Right reaches the C906 blank ✓' : 'did not reach the blank ✗');
} finally { await browser.close(); }
