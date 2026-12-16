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
  const controls = await page.evaluate(() => [...document.querySelectorAll('button,[role="tab"]')]
    .filter((n) => n.getBoundingClientRect().width > 0)
    .map((n) => ({ title: n.getAttribute('title') ?? '', aria: n.getAttribute('aria-label') ?? '', text: (n.textContent ?? '').trim().slice(0, 16), top: Math.round(n.getBoundingClientRect().top) }))
    .filter((c) => c.top < 200 && (c.title || c.aria || c.text))
    .slice(0, 20));
  console.log(JSON.stringify(controls));
} finally { await browser.close(); }
