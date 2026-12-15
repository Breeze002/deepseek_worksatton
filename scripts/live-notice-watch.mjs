import { chromium } from 'playwright';
const url = process.argv[2];
const seconds = Number(process.argv[3] ?? '90');
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const snap = () => page.evaluate(() => [...document.querySelectorAll('.dsc-notice')].map((node) => `${node.className.includes('is-done') ? 'done' : node.className.includes('is-waiting') ? 'waiting' : 'running'}:${node.textContent.trim().slice(0, 30)}`).join(' | '));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  let previous = await snap();
  console.log('T+0', previous || '(empty)');
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    await page.waitForTimeout(3000);
    const now = await snap();
    if (now !== previous) {
      console.log(`T+${Math.round(seconds - (deadline - Date.now()) / 1000)}s`, now || '(empty)');
      previous = now;
    }
  }
  console.log('END', previous || '(empty)');
} finally { await browser.close(); }
