import { chromium } from 'playwright';
const url = process.argv[2];
const endAt = process.argv[3] ?? '11:37';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const TARGET = 'session-2d3a5594-0176-4b9e-92c2-c5f1e33d1ddb';
const snap = () => page.evaluate((id) => {
  let stored = [];
  try { stored = JSON.parse(window.sessionStorage.getItem('dsc.notices.v1') ?? '[]'); } catch { /* ignore */ }
  return {
    running: window.__sessionCards?.sessionIndex()?.[id]?.running === true,
    noticeInList: [...document.querySelectorAll('.dsc-notice')].some((n) => n.getAttribute('data-notice-session') === id),
    noticeStored: stored.filter((n) => n.sessionId === id).map((n) => n.phase),
  };
}, TARGET);
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(1500);
  let sawRun = false;
  let sawNotice = false;
  let lastRunning = false;
  const startedAt = Date.now();
  console.log('START', new Date().toLocaleTimeString('zh-CN'), JSON.stringify(await snap()));
  for (;;) {
    const now = new Date();
    const clock = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    const s = await snap();
    if (s.running) sawRun = true;
    if (s.noticeInList || s.noticeStored.length > 0) sawNotice = true;
    if (s.running !== lastRunning) {
      lastRunning = s.running;
      console.log(now.toLocaleTimeString('zh-CN'), 'RUNNING=' + s.running, JSON.stringify(s));
    }
    if (clock >= endAt) break;
    if (Date.now() - startedAt > 30 * 60 * 1000) break;
    await page.waitForTimeout(3000);
  }
  console.log('END', new Date().toLocaleTimeString('zh-CN'), JSON.stringify(await snap()), 'sawRun', sawRun, 'sawNotice', sawNotice);
  console.log('VERDICT', sawRun && !sawNotice ? 'a real scheduled run happened and raised no notice ✓' : sawRun ? 'scheduled run raised a notice ✗' : 'no scheduled run observed');
} finally { await browser.close(); }
