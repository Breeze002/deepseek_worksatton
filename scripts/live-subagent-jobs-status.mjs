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
  const snap = () => page.evaluate(() => ({
    rows: [...document.querySelectorAll('.dsc-member-panel .dsc-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim().slice(0, 70)).filter((t) => /子agent|后台任务|Subagents|Jobs/.test(t)),
    notices: [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].map((n) => n.textContent.replace(/\s+/g, ' ').trim().slice(0, 90)).filter((t) => /子agent|后台任务|Subagents|Jobs/.test(t)),
    header: [...document.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? '').filter((t) => /subagent|background job/i.test(t)),
  }));
  const first = await snap();
  console.log('SNAP', JSON.stringify(first, null, 1));
  // Sample a few times so a transient subagent/job run has a chance to show up.
  for (let i = 0; i < 5; i += 1) {
    await page.waitForTimeout(4000);
    const s = await snap();
    if (JSON.stringify(s) !== JSON.stringify(first)) { console.log('CHANGED', JSON.stringify(s, null, 1)); break; }
  }
} finally { await browser.close(); }
