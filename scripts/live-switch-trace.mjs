import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2200);
  await page.evaluate(() => {
    window.__trace = [];
    const snap = (why) => window.__trace.push(`${Date.now() % 100000} ${why} board=${document.querySelector('.dsc-root') !== null} anchor=${document.querySelector('.dsc-reading-anchor') !== null} cover=${document.querySelector('.dsc-member-panel') !== null}`);
    window.__snap = snap;
    new MutationObserver(() => snap('mut')).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('click', (e) => snap(`click on ${e.target?.className ?? e.target?.tagName}`), true);
    snap('start');
  });
  await page.evaluate(() => document.querySelector('.dsc-mp-switch')?.click());
  await page.waitForTimeout(1500);
  const trace = await page.evaluate(() => window.__trace.slice(0, 25));
  console.log(trace.join('\n'));
} finally { await browser.close(); }
