import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const notices = () => page.evaluate(() => [...document.querySelectorAll('.dsc-notice')].map((node) => ({ cls: node.className, text: node.textContent.trim(), session: node.getAttribute('data-notice-session') })));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(9000);
  const before = await notices();
  const currentBefore = await page.evaluate(() => window.__sessionCards.currentSessionId());
  console.log('BEFORE', JSON.stringify(before.slice(0, 4)), 'current', currentBefore.slice(0, 22));
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', key: 'n', altKey: true, bubbles: true })));
  await page.waitForTimeout(1500);
  const after = await notices();
  const currentAfter = await page.evaluate(() => window.__sessionCards.currentSessionId());
  console.log('AFTER', JSON.stringify(after.slice(0, 4)), 'current', currentAfter.slice(0, 22));
  console.log('VERDICT', before.length > 0 && currentAfter !== currentBefore ? `Alt+N switched to ${currentAfter.slice(0, 18)} ✓` : 'no switch');
} finally { await browser.close(); }
