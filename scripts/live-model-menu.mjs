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
  await page.waitForTimeout(6000);
  const buttons = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => ({
    title: b.getAttribute('title') ?? '',
    aria: b.getAttribute('aria-label') ?? '',
    text: (b.textContent ?? '').trim().slice(0, 30),
  })).filter((b) => /model|模型|Flash|Pro|DeepSeek/i.test(`${b.title} ${b.aria} ${b.text}`)).slice(0, 8));
  console.log('MODEL_BUTTONS', JSON.stringify(buttons));
} finally { await browser.close(); }
