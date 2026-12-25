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
  const info = () => page.evaluate(() => {
    const scrollers = [...document.querySelectorAll('div')].filter((n) => {
      const s = getComputedStyle(n);
      return (s.overflowY === 'auto' || s.overflowY === 'scroll') && n.querySelector('[data-slot="conversation.chat.flow"]') !== null && n.scrollHeight > n.clientHeight + 24;
    }).sort((a, b) => b.clientHeight - a.clientHeight);
    const node = scrollers[0];
    if (node === undefined) return null;
    const flow = node.querySelector('[data-slot="conversation.chat.flow"]');
    const box = node.getBoundingClientRect();
    const kids = [...flow.children];
    const topKid = kids.find((k) => k.getBoundingClientRect().bottom > box.top + 2);
    const bottomKid = [...kids].reverse().find((k) => k.getBoundingClientRect().top < box.bottom - 2);
    return {
      top: Math.round(node.scrollTop), height: Math.round(node.scrollHeight),
      kids: kids.length,
      visible: (topKid?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 50),
      bottomVisible: (bottomKid?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 30),
    };
  });
  console.log('START', JSON.stringify(await info()));
  const box = await page.evaluate(() => {
    const s = [...document.querySelectorAll('div')].find((n) => (getComputedStyle(n).overflowY === 'auto' || getComputedStyle(n).overflowY === 'scroll') && n.querySelector('[data-slot="conversation.chat.flow"]') !== null && n.scrollHeight > n.clientHeight + 24);
    const b = s.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  await page.mouse.move(box.x, box.y);
  for (let i = 0; i < 14; i += 1) {
    await page.mouse.wheel(0, -1200);
    await page.waitForTimeout(500);
    console.log(i, JSON.stringify(await info()));
  }
} finally { await browser.close(); }
