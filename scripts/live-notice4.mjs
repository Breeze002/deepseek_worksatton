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
const probe = () => page.evaluate(() => {
  const n = document.querySelector('.dsc-notice');
  if (n === null) return { notice: false };
  const r = n.getBoundingClientRect();
  const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { rect: [Math.round(r.left), Math.round(r.top)], top: t === null ? null : `${t.tagName}.${String(t.className).slice(0, 30)}`, panel: document.querySelector('.dsc-member-panel') !== null };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(9000);
  console.log('PLAIN', JSON.stringify(await probe()));
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  console.log('COVER', JSON.stringify(await probe()));
} finally { await browser.close(); }
