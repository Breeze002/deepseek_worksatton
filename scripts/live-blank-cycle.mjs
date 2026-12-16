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
const snap = () => page.evaluate(() => ({
  current: window.__sessionCards.currentSessionId().slice(0, 22),
  rows: [...document.querySelectorAll('.dsc-member-panel .dsc-row')].map((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').trim()),
  cover: document.querySelector('.dsc-member-panel') !== null,
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  // Pick the first member row that is not bundled and click its blank-bundle button on hover.
  const picked = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')];
    const row = rows.find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').includes('+') === false && r.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]') !== null);
    if (row === undefined) return null;
    const b = row.getBoundingClientRect();
    row.setAttribute('data-probe', '1');
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, alias: row.querySelector('.dsc-row-alias')?.textContent ?? '' };
  });
  console.log('PICKED', JSON.stringify(picked));
  if (picked === null) process.exit(0);
  await page.mouse.move(picked.x, picked.y);
  await page.waitForTimeout(400);
  const before = await snap();
  const beforeCurrent = await page.evaluate(() => window.__sessionCards.currentSessionId());
  await page.evaluate(() => {
    const row = document.querySelector('[data-probe]');
    row?.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]')?.click();
  });
  await page.waitForTimeout(4000);
  const afterBundle = await snap();
  await key('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(2500);
  const afterRight = await snap();
  await key('ArrowLeft', 'ArrowLeft', { altKey: true });
  await page.waitForTimeout(2500);
  const afterLeft = await snap();
  console.log('BEFORE', JSON.stringify(before));
  console.log('AFTER_BUNDLE', JSON.stringify(afterBundle));
  console.log('AFTER_RIGHT', JSON.stringify(afterRight), afterRight.current !== before.current ? 'switched ✓' : 'did NOT switch ✗');
  console.log('AFTER_LEFT', JSON.stringify(afterLeft), afterLeft.current === before.current ? 'back to start ✓' : 'not back ✗');
} finally { await browser.close(); }
