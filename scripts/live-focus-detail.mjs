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
const detail = () => page.evaluate(() => {
  const active = document.activeElement;
  return {
    active: active === null ? 'none' : `${active.tagName}.${(active.className || '').toString().slice(0, 40)}`,
    text: (active?.textContent ?? '').trim().slice(0, 20),
    panels: document.querySelectorAll('.dsc-member-panel').length,
    inPanel: active?.closest?.('.dsc-member-panel') !== null && active?.closest?.('.dsc-member-panel') !== undefined,
    composer: active?.matches?.('[data-composer-input]') ?? false,
    pulls: window.__pullCount ?? 0,
    composers: document.querySelectorAll('[data-composer-input]').length,
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  console.log('BEFORE', JSON.stringify(await detail()));
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    const target = rows[1] ?? rows[0];
    const button = target?.querySelector('.dsc-row-main');
    if (button !== undefined) {
      button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      button.click();
    }
  });
  await page.waitForTimeout(1200);
  console.log('T+1.2s', JSON.stringify(await detail()));
  await page.waitForTimeout(2000);
  console.log('T+3.2s', JSON.stringify(await detail()));
} finally { await browser.close(); }
