/**
 * The side-question panel must stay with the Session that opened it: visible there, gone elsewhere.
 */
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
const snap = () => page.evaluate(() => ({
  panel: document.querySelector('.dsc-btw') !== null,
  owner: document.querySelector('.dsc-btw-root')?.getAttribute('data-btw-session') ?? null,
  current: window.__sessionCards?.currentSessionId?.() ?? null,
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  await press('KeyB', 'b', { ctrlKey: true, altKey: true });
  await page.waitForTimeout(700);
  const opened = await snap();
  await press('Digit2', '2', { altKey: true });
  await page.waitForTimeout(2500);
  const away = await snap();
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const back = await snap();
  console.log('SNAP', JSON.stringify({ opened, away, back }));
  const ok = opened.panel === true && away.panel === false && back.panel === true && opened.owner === opened.current;
  console.log('VERDICT', ok ? 'the panel stays with its own Session ✓' : 'it does not follow the Session ✗');
} finally {
  await browser.close();
}
