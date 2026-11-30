import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage();
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (typeof AbortSignal.any !== 'function') AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  await press('KeyB', 'b', { ctrlKey: true, altKey: true });
  await page.waitForTimeout(900);
  const r = await page.evaluate(async () => {
    const input = document.querySelector('.dsc-btw-input');
    if (input === null) return { step: 'no-input' };
    const before = document.activeElement?.tagName ?? 'none';
    input.focus();
    const immediate = document.activeElement === input;
    await new Promise((r) => setTimeout(r, 300));
    const after300 = document.activeElement === input;
    await new Promise((r) => setTimeout(r, 700));
    const after1000 = document.activeElement === input;
    return { step: 'focused', before, immediate, after300, after1000, now: document.activeElement?.tagName ?? 'none', nowClass: document.activeElement?.className ?? '' };
  });
  console.log('RESULT', JSON.stringify(r));
} finally { await browser.close(); }
