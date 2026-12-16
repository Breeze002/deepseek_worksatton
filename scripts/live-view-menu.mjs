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
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '') === 'View options')?.click());
  await page.waitForTimeout(800);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"],[role="option"],button')]
    .filter((n) => n.getBoundingClientRect().width > 0)
    .map((n) => ({ text: (n.textContent ?? '').trim().slice(0, 30), role: n.getAttribute('role') ?? '' }))
    .filter((n) => n.text.length > 0 && n.text.length < 30)
    .slice(0, 20));
  console.log(JSON.stringify(items));
} finally { await browser.close(); }
