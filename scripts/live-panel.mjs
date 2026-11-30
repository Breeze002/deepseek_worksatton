import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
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
  await page.waitForTimeout(6000);
  const before = await page.evaluate(() => window.__sessionCards.currentSessionId());
  // open the plugin's sidebar entry
  await page.evaluate(() => {
    const node = [...document.querySelectorAll('button, a, [role=button], li, div')]
      .find((el) => (el.textContent ?? '').trim() === 'Session cards' && el.getBoundingClientRect().height > 10);
    node?.click();
  });
  await page.waitForTimeout(2500);
  const afterOpen = await page.evaluate(() => ({
    board: document.querySelector('.dsc-root') !== null,
    panel: document.querySelector('.dsc-member-panel') !== null,
    rows: document.querySelectorAll('.dsc-row').length,
    sheet: document.querySelectorAll('.dsc-sheet, .dsc-board, [data-dsc]').length,
  }));
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const afterAlt = await page.evaluate(() => window.__sessionCards.currentSessionId());
  console.log('RESULT', JSON.stringify({ before, afterOpen, afterAlt, moved: before !== afterAlt, errors: errors.slice(0, 4) }));
} finally {
  await browser.close();
}
