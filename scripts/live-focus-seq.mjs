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
  await page.evaluate(() => {
    window.__focusSamples = [];
    const sample = () => window.__focusSamples.push(`${Math.round(performance.now())}:${document.activeElement?.className || document.activeElement?.tagName}`);
    window.__focusTimer = setInterval(sample, 100);
  });
  await press('KeyB', 'b', { ctrlKey: true, altKey: true });
  await page.waitForTimeout(1500);
  const samples = await page.evaluate(() => { clearInterval(window.__focusTimer); return window.__focusSamples; });
  console.log(JSON.stringify(samples.slice(0, 16)));
} finally { await browser.close(); }
