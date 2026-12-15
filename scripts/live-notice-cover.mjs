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
  const before = await page.evaluate(() => ({
    cover: document.querySelector('.dsc-member-panel') !== null,
    stack: document.querySelector('.dsc-notice-stack') !== null,
    floating: document.querySelectorAll('.dsc-notice-stack .dsc-notice').length,
  }));
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => {
    const cover = document.querySelector('.dsc-member-panel');
    const list = cover?.querySelector('.dsc-mp-list');
    const half = cover?.querySelector('.dsc-mp-notices');
    const box = (node) => (node === null || node === undefined ? null : (() => { const r = node.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; })());
    return {
      cover: cover !== null,
      stack: document.querySelector('.dsc-notice-stack') !== null,
      floating: document.querySelectorAll('.dsc-notice-stack .dsc-notice').length,
      list: box(list),
      half: box(half),
      inHalf: cover?.querySelectorAll('.dsc-mp-notices .dsc-notice').length ?? 0,
      halfText: cover?.querySelector('.dsc-mp-notices')?.textContent?.trim().slice(0, 80) ?? '',
      borderTop: half === null || half === undefined ? '' : getComputedStyle(half).borderTopWidth,
    };
  });
  console.log('BEFORE', JSON.stringify(before));
  console.log('AFTER', JSON.stringify(after));
} finally { await browser.close(); }
