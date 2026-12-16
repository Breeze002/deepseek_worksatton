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
  await page.waitForTimeout(7000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  const out = await page.evaluate(() => {
    const anchor = document.querySelector('.dsc-reading-anchor');
    const header = anchor?.closest('[class*="header"], header') ?? anchor?.parentElement?.parentElement ?? null;
    const inHeader = [...document.querySelectorAll('button,[role="tab"]')]
      .filter((n) => n.getBoundingClientRect().width > 0 && anchor !== null && n.getBoundingClientRect().top < anchor.getBoundingClientRect().top + 40)
      .map((n) => ({ title: n.getAttribute('title') ?? '', aria: n.getAttribute('aria-label') ?? '', text: (n.textContent ?? '').trim().slice(0, 14) }))
      .filter((c) => c.title || c.aria || c.text);
    return { anchorTop: anchor === null ? null : Math.round(anchor.getBoundingClientRect().top), buttons: inHeader.slice(0, 20) };
  });
  console.log(JSON.stringify(out));
} finally { await browser.close(); }
