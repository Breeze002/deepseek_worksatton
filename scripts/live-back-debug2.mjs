import { chromium } from 'playwright';
const url = process.argv[2];
const sid = process.argv[3];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const topFloor = () => page.evaluate(() => {
  const node = [...document.querySelectorAll('div')].find((n) => (getComputedStyle(n).overflowY === 'auto' || getComputedStyle(n).overflowY === 'scroll') && n.querySelector('[data-slot="conversation.chat.flow"]') !== null && n.scrollHeight > n.clientHeight + 24);
  if (node === undefined) return null;
  return { top: Math.round(node.scrollTop), floor: Math.round(node.scrollHeight - node.clientHeight) };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await page.evaluate((id) => window.__sessionCards.openSession(id), sid);
  await page.waitForTimeout(3500);
  const box = await page.evaluate(() => {
    const n = [...document.querySelectorAll('div')].find((x) => (getComputedStyle(x).overflowY === 'auto' || getComputedStyle(x).overflowY === 'scroll') && x.querySelector('[data-slot="conversation.chat.flow"]') !== null && x.scrollHeight > x.clientHeight + 24);
    const b = n.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  await page.mouse.move(box.x, box.y);
  await page.mouse.wheel(0, -1600);
  await page.waitForTimeout(700);
  console.log('BEFORE', JSON.stringify(await topFloor()));
  await page.evaluate(() => document.querySelector('button[aria-label="回到底部"], button[aria-label="Back to bottom"]')?.click());
  await page.waitForTimeout(600);
  console.log('AFTER_JS_CLICK', JSON.stringify(await topFloor()));
  await page.evaluate(() => {
    const node = [...document.querySelectorAll('div')].find((n) => (getComputedStyle(n).overflowY === 'auto' || getComputedStyle(n).overflowY === 'scroll') && n.querySelector('[data-slot="conversation.chat.flow"]') !== null && n.scrollHeight > n.clientHeight + 24);
    window.__node = node;
    node.scrollTop = node.scrollHeight - node.clientHeight;
  });
  await page.waitForTimeout(600);
  console.log('AFTER_DIRECT_SCROLL', JSON.stringify(await topFloor()));
} finally { await browser.close(); }
