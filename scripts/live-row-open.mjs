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
  await page.waitForTimeout(8000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  const before = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')];
    const row = rows.find((r) => r.querySelector('[data-drag-row]') !== null);
    return {
      openButtons: document.querySelectorAll('.dsc-member-panel button[title="Open session"], .dsc-member-panel button[title="打开会话"]').length,
      current: window.__sessionCards.currentSessionId(),
      alias: (row?.querySelector('.dsc-row-alias')?.textContent ?? '').trim(),
    };
  });
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row[data-drag-row]')];
    rows[1]?.querySelector('.dsc-row-main')?.click();
  });
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({ current: window.__sessionCards.currentSessionId() }));
  console.log('OPEN_BUTTONS', before.openButtons);
  console.log('CLICK_ROW', before.current !== after.current ? 'opened that conversation ✓' : 'did not switch ✗');
} finally { await browser.close(); }
