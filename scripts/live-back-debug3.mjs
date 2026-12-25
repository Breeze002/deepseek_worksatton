import { chromium } from 'playwright';
const url = process.argv[2];
const sid = process.argv[3];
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
  await page.evaluate(() => {
    const node = [...document.querySelectorAll('div')].find((n) => (getComputedStyle(n).overflowY === 'auto' || getComputedStyle(n).overflowY === 'scroll') && n.querySelector('[data-slot="conversation.chat.flow"]') !== null && n.scrollHeight > n.clientHeight + 24);
    window.__node = node;
    window.__events = [];
    const snapshot = (label) => window.__events.push({ label, top: Math.round(node.scrollTop), floor: Math.round(node.scrollHeight - node.clientHeight), h: Math.round(node.scrollHeight), t: performance.now() - (window.__t0 ?? 0) });
    window.__snap = snapshot;
    window.__t0 = performance.now();
    node.addEventListener('scroll', () => snapshot('scroll'));
    const original = node.scrollTo.bind(node);
    node.scrollTo = (...args) => { snapshot('scrollTo'); return original(...args); };
    const button = document.querySelector('button[aria-label="回到底部"], button[aria-label="Back to bottom"]');
    button?.addEventListener('click', () => snapshot('button-click'), true);
  });
  const buttonBox = await page.evaluate(() => {
    const b = document.querySelector('button[aria-label="回到底部"], button[aria-label="Back to bottom"]');
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.evaluate(() => window.__snap('before'));
  await page.mouse.click(buttonBox.x, buttonBox.y);
  await page.waitForTimeout(80);
  await page.evaluate(() => window.__snap('t+80'));
  await page.waitForTimeout(150);
  await page.evaluate(() => window.__snap('t+230'));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__snap('t+530'));
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__snap('t+1130'));
  console.log('DEBUG', JSON.stringify(await page.evaluate(() => window.__dscReadingDebug ?? null)));
  console.log(JSON.stringify(await page.evaluate(() => window.__events), null, 0));
} finally { await browser.close(); }
