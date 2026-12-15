import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await contextInit(page);
async function contextInit(p) {
  await p.addInitScript(() => {
    if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
    if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
  });
}
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
const current = () => page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2000);
  await press('Digit2', '2', { altKey: true });
  await page.waitForTimeout(2000);
  const viewed = await current();
  await press('Digit2', '2', { ctrlKey: true, shiftKey: true });
  await page.waitForTimeout(2000);
  const otherGroup = await current();
  await press('Digit1', '1', { ctrlKey: true, shiftKey: true });
  await page.waitForTimeout(2000);
  const back = await current();
  console.log('VIEWED', viewed.slice(0, 22), 'OTHER_GROUP', otherGroup.slice(0, 22), 'BACK', back.slice(0, 22));
  console.log('VERDICT', back === viewed ? 'returns to the last viewed session ✓' : 'landed elsewhere ✗');
} finally { await browser.close(); }
