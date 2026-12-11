import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
await context.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  // bundle the first two rows
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    rows[0]?.querySelector('button[title="捆绑两个人"], button[title="Bundle two members"]')?.click();
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    rows[1]?.querySelector('button[title="捆绑两个人"], button[title="Bundle two members"]')?.click();
  });
  await page.waitForTimeout(1000);
  const info = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').includes(' + '));
    return { merged: row !== undefined, alias: row?.querySelector('.dsc-row-alias')?.textContent ?? '', side: row?.querySelector('button[title="并排打开（新窗口）"], button[title="Open side by side (new window)"]') !== null };
  });
  console.log('ROW', JSON.stringify(info));
  if (info.side !== true) { console.log('NO_SIDE_BUTTON'); process.exit(0); }
  const popupPromise = context.waitForEvent('page', { timeout: 20000 }).catch(() => null);
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').includes(' + '));
    row?.querySelector('button[title="并排打开（新窗口）"], button[title="Open side by side (new window)"]')?.click();
  });
  const popup = await popupPromise;
  if (popup === null) { console.log('NO_POPUP'); process.exit(0); }
  await popup.waitForLoadState('domcontentloaded').catch(() => {});
  await popup.waitForTimeout(9000);
  const state = await popup.evaluate(() => ({
    param: new URLSearchParams(location.search).get('cards_session'),
    current: window.__sessionCards?.currentSessionId?.() ?? '',
    composer: document.querySelector('[data-composer-input]') !== null,
  })).catch(() => ({ error: true }));
  console.log('POPUP_URL', popup.url().slice(0, 120));
  console.log('POPUP', JSON.stringify(state));
} finally { await browser.close(); }
