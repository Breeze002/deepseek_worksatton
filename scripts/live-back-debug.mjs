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
  console.log('SETUP', JSON.stringify(await page.evaluate(() => {
    const node = [...document.querySelectorAll('div')].find((n) => (getComputedStyle(n).overflowY === 'auto' || getComputedStyle(n).overflowY === 'scroll') && n.querySelector('[data-slot="conversation.chat.flow"]') !== null && n.scrollHeight > n.clientHeight + 24);
    const button = document.querySelector('button[aria-label="回到底部"], button[aria-label="Back to bottom"]');
    return {
      top: Math.round(node.scrollTop), floor: Math.round(node.scrollHeight - node.clientHeight),
      button: button !== null,
      inConvo: button?.closest('[data-slot="main.conversation"]') !== null,
      inScroller: button !== null && node.contains(button),
      inPanel: button?.closest('.dsc-member-panel') !== null,
    };
  })));
  await page.evaluate(() => {
    const node = [...document.querySelectorAll('div')].find((n) => (getComputedStyle(n).overflowY === 'auto' || getComputedStyle(n).overflowY === 'scroll') && n.querySelector('[data-slot="conversation.chat.flow"]') !== null && n.scrollHeight > n.clientHeight + 24);
    window.__topTrace = [];
    node.addEventListener('scroll', () => window.__topTrace.push(Math.round(node.scrollTop)));
    window.__pd = [];
    document.addEventListener('pointerdown', (event) => {
      window.__pd.push({ tag: event.target?.tagName, inConvo: event.target?.closest?.('[data-slot="main.conversation"]') !== null, inScroller: node.contains(event.target), inPanel: event.target?.closest?.('.dsc-member-panel') !== null });
    }, true);
  });
  const buttonBox = await page.evaluate(() => {
    const b = document.querySelector('button[aria-label="回到底部"], button[aria-label="Back to bottom"]');
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(buttonBox.x, buttonBox.y);
  await page.waitForTimeout(1200);
  console.log('TRACE', JSON.stringify(await page.evaluate(() => ({
    topTrace: window.__topTrace, pd: window.__pd,
    now: Math.round([...document.querySelectorAll('div')].find((n) => (getComputedStyle(n).overflowY === 'auto' || getComputedStyle(n).overflowY === 'scroll') && n.querySelector('[data-slot="conversation.chat.flow"]') !== null && n.scrollHeight > n.clientHeight + 24).scrollTop),
  }))));
} finally { await browser.close(); }
