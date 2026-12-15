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
  const info = await page.evaluate(() => {
    const cover = document.querySelector('.dsc-member-panel');
    const list = cover?.querySelector('.dsc-mp-list');
    const half = cover?.querySelector('.dsc-mp-notices');
    const r = (n) => (n === null || n === undefined ? null : [Math.round(n.getBoundingClientRect().top), Math.round(n.getBoundingClientRect().height)]);
    const items = [...(half?.querySelectorAll('.dsc-notice') ?? [])].map((n) => n.className.replace('dsc-notice ', '') + ':' + n.textContent.trim().slice(0, 24));
    return { list: r(list), half: r(half), items, hint: half?.querySelector('.dsc-mp-notices-hint')?.textContent ?? '' };
  });
  console.log(JSON.stringify(info));
} finally { await browser.close(); }
