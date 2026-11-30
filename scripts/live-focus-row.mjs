import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (typeof AbortSignal.any !== 'function') AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
const snap = () => page.evaluate(() => {
  const active = document.activeElement;
  return {
    active: active === null ? 'none' : `${active.tagName}.${(active.className || '').toString().split(' ').slice(0, 2).join('.')}`,
    inRow: active?.closest?.('.dsc-row') !== null && active?.closest?.('.dsc-row') !== undefined,
    composerFocused: active?.matches?.('[data-composer-input]') ?? false,
    rows: document.querySelectorAll('.dsc-row').length,
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const before = await snap();
  // click the second member row, the way a reader switches
  const clicked = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    const target = rows[1] ?? rows[0];
    target?.querySelector('.dsc-row-main')?.click();
    return target === undefined ? 'no-row' : (target.textContent ?? '').trim().slice(0, 12);
  });
  await page.waitForTimeout(3000);
  const after = await snap();
  console.log('BEFORE', JSON.stringify(before));
  console.log('CLICKED', JSON.stringify(clicked));
  console.log('AFTER', JSON.stringify(after));
} finally { await browser.close(); }
