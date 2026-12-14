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
const rows = () => page.evaluate(() => {
  const panel = document.querySelector('.dsc-member-panel');
  return [...(panel?.querySelectorAll('.dsc-row') ?? [])].filter((row) => !row.textContent.includes('Group chat'))
    .map((row) => ({ alias: row.querySelector('.dsc-row-alias')?.textContent ?? '', hint: row.querySelector('.dsc-row-key')?.textContent ?? '' }));
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const before = await rows();
  const mergedAt = before.findIndex((row) => row.alias.includes(' + '));
  console.log('ROWS', JSON.stringify(before.slice(0, 4)), 'mergedAt', mergedAt, 'count', before.length);
  for (const index of [0, 1, 2, 3]) {
    const hint = before[index]?.hint ?? '';
    const digit = hint.replace('Alt+', '');
    if (digit.length === 0) continue;
    await press(`Digit${digit}`, digit, { altKey: true });
    await page.waitForTimeout(1200);
    const current = await page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
    console.log(`Alt+${digit} -> ${current.slice(0, 22)}  (row ${index}: ${before[index].alias.slice(0, 24)})`);
  }
} finally { await browser.close(); }
