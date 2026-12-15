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
  await page.waitForTimeout(9000);
  const look = await page.evaluate(() => {
    const stack = document.querySelector('.dsc-notice-stack');
    const notice = document.querySelector('.dsc-notice');
    if (stack === null || notice === null) return { stack: stack !== null, notice: notice !== null };
    const s = stack.getBoundingClientRect();
    const n = notice.getBoundingClientRect();
    const top = document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2);
    const style = getComputedStyle(stack);
    return {
      stack: { x: Math.round(s.x), y: Math.round(s.y), w: Math.round(s.width), h: Math.round(s.height), position: style.position, z: style.zIndex, display: style.display, visibility: style.visibility, opacity: style.opacity },
      notice: { x: Math.round(n.x), y: Math.round(n.y), w: Math.round(n.width), h: Math.round(n.height) },
      topAtNotice: top === null ? 'none' : `${top.tagName}.${(top.className || '').toString().slice(0, 30)}`,
      noticeContainsTop: top !== null && notice.contains(top),
    };
  });
  console.log(JSON.stringify(look));
  await page.screenshot({ path: '/tmp/notice-shot.png' });
} finally { await browser.close(); }
