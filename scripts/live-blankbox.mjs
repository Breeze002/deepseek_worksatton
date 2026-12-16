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
  await page.hover('.dsc-member-panel .dsc-row');
  await page.waitForTimeout(400);
  console.log(JSON.stringify(await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].slice(0, 3);
    return rows.map((row) => ({
      alias: row.querySelector('.dsc-row-alias')?.textContent ?? '',
      actions: [...row.querySelectorAll('.dsc-row-actions button')].map((b) => {
        const r = b.getBoundingClientRect();
        const s = getComputedStyle(b);
        return { title: b.getAttribute('title'), x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), display: s.display, vis: s.visibility, op: s.opacity, parentW: Math.round(b.parentElement.getBoundingClientRect().width), rowW: Math.round(row.getBoundingClientRect().width) };
      }),
    }));
  }), null, 1));
} finally { await browser.close(); }
