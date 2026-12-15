import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const snap = () => page.evaluate(() => ({
  notices: [...document.querySelectorAll('.dsc-notice')].map((n) => `${n.className.replace('dsc-notice ', '')}:${(n.getAttribute('data-notice-session') ?? '').slice(0, 16)}`),
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const before = await snap();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  const after = await snap();
  console.log('BEFORE', JSON.stringify(before.notices));
  console.log('AFTER ', JSON.stringify(after.notices));
  console.log('VERDICT', after.notices.length >= before.notices.length && before.notices.length > 0 ? 'notices survive reload ✓' : 'notices lost ✗');
} finally { await browser.close(); }
