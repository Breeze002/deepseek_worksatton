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
const state = () => page.evaluate(() => ({
  board: document.querySelector('.dsc-root') !== null,
  conversation: document.querySelector('.dsc-reading-anchor') !== null,
  cover: document.querySelector('.dsc-member-panel') !== null,
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2200);
  console.log('BEFORE', JSON.stringify(await state()));
  const clicked = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((entry) => !entry.textContent.includes('Group chat') && (entry.querySelector('.dsc-row-alias')?.textContent ?? '').includes(' + '));
    const button = row?.querySelector('button[title="复制会话 ID"], button[title="Copy Session ID"]');
    button?.click();
    return { found: button !== undefined, title: button?.getAttribute('title') ?? '' };
  });
  await page.waitForTimeout(1200);
  console.log('CLICKED', clicked, 'AFTER', JSON.stringify(await state()));
} finally { await browser.close(); }
