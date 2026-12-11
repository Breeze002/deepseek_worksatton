import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
const rowsInfo = () => page.evaluate(() => {
  const panel = document.querySelector('.dsc-member-panel');
  if (panel === null) return { panel: false };
  const rows = [...panel.querySelectorAll('.dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
  return {
    panel: true,
    count: rows.length,
    aliases: rows.map((row) => row.querySelector('.dsc-row-alias')?.textContent ?? ''),
    bundleButtons: rows.map((row) => row.querySelector('button[title="捆绑两个人"], button[title="Bundle two members"]') !== null),
    unbundleButtons: rows.map((row) => row.querySelector('button[title="解绑"], button[title="Unbundle"]') !== null),
  };
});
const current = () => page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const before = await rowsInfo();
  console.log('BEFORE', JSON.stringify(before));
  // bundle the first two rows
  await page.evaluate(() => {
    const panel = document.querySelector('.dsc-member-panel');
    const rows = [...panel.querySelectorAll('.dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    rows[0]?.querySelector('button[title="捆绑两个人"], button[title="Bundle two members"]')?.click();
  });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const panel = document.querySelector('.dsc-member-panel');
    const rows = [...panel.querySelectorAll('.dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    rows[1]?.querySelector('button[title="捆绑两个人"], button[title="Bundle two members"]')?.click();
  });
  await page.waitForTimeout(1200);
  const after = await rowsInfo();
  console.log('AFTER_BUNDLE', JSON.stringify(after));
  // switch panes with Alt+Left/Right
  const merged = await page.evaluate(() => {
    const panel = document.querySelector('.dsc-member-panel');
    const rows = [...panel.querySelectorAll('.dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    const index = rows.findIndex((row) => (row.querySelector('.dsc-row-alias')?.textContent ?? '').includes(' + '));
    rows[index]?.querySelector('.dsc-row-main')?.click();
    return index;
  });
  await page.waitForTimeout(1500);
  const first = await current();
  await press('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(1500);
  const second = await current();
  await press('ArrowLeft', 'ArrowLeft', { altKey: true });
  await page.waitForTimeout(1500);
  const back = await current();
  console.log('MERGED_ROW', merged, 'FIRST', first.slice(0, 20), 'AFTER_RIGHT', second.slice(0, 20), 'AFTER_LEFT', back.slice(0, 20));
  // unbundle to leave the board as it was
  await page.evaluate(() => {
    const panel = document.querySelector('.dsc-member-panel');
    const rows = [...panel.querySelectorAll('.dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    rows.find((row) => row.querySelector('button[title="解绑"], button[title="Unbundle"]') !== null)
      ?.querySelector('button[title="解绑"], button[title="Unbundle"]')?.click();
  });
  await page.waitForTimeout(1200);
  console.log('AFTER_UNBUNDLE', JSON.stringify(await rowsInfo()));
} finally { await browser.close(); }
