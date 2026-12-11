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
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const found = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((node) => node.querySelector('button[title="重命名"], button[title="Rename"]') !== null);
    const alias = row?.querySelector('.dsc-row-alias')?.textContent ?? '';
    row?.querySelector('button[title="重命名"], button[title="Rename"]')?.click();
    return { rows: document.querySelectorAll('.dsc-member-panel .dsc-row').length, alias };
  });
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => {
    const input = document.querySelector('.dsc-row-rename');
    return { input: input !== null, value: input?.value ?? null, focused: document.activeElement === input };
  });
  console.log('ROW', JSON.stringify(found));
  console.log('EDITOR', JSON.stringify(after));
  console.log('VERDICT', after.input === true && after.value === found.alias ? 'rename opens inline with the current name ✓' : 'rename control missing ✗');
} finally { await browser.close(); }
