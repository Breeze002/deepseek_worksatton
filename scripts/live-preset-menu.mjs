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
  const controls = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => ({
    title: b.getAttribute('title') ?? '',
    aria: b.getAttribute('aria-label') ?? '',
    text: (b.textContent ?? '').trim().slice(0, 24),
    visible: b.getBoundingClientRect().width > 0,
  })).filter((b) => b.visible && /preset|人设|agent|执行者|主Agent|standard/i.test(`${b.title} ${b.aria} ${b.text}`)).slice(0, 10));
  console.log('PRESET_CONTROLS', JSON.stringify(controls));
} finally { await browser.close(); }
