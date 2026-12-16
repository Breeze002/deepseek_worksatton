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
const count = () => page.evaluate(() => ({
  cover: document.querySelector('.dsc-member-panel') !== null,
  notices: document.querySelectorAll('.dsc-mp-notices .dsc-notice').length,
  phases: [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].map((n) => n.className),
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const before = await count();
  await page.evaluate(() => document.querySelector('.dsc-mp-notices .dsc-notice')?.click());
  await page.waitForTimeout(1800);
  const afterClick = await count();
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(500);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(1800);
  const afterPick = await count();
  console.log('BEFORE', JSON.stringify(before));
  console.log('CLICK ', JSON.stringify(afterClick), before.notices > 0 && afterClick.notices === before.notices - 1 ? 'click clears ✓' : 'click did not clear ✗');
  console.log('PICK  ', JSON.stringify(afterPick), afterClick.notices > 0 && afterPick.notices === afterClick.notices ? 'Alt+I pick keeps ✓' : 'pick cleared ✗');
} finally { await browser.close(); }
