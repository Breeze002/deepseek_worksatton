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
  const info = await page.evaluate(() => {
    const panel = document.querySelector('.dsc-member-panel');
    const list = document.querySelector('.dsc-mp-list');
    const notices = document.querySelector('.dsc-mp-notices');
    const box = (n) => { if (n === null) return null; const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
    const scrollInfo = (n) => n === null ? null : { top: Math.round(n.scrollTop), h: Math.round(n.scrollHeight), client: Math.round(n.clientHeight), overflow: getComputedStyle(n).overflowY };
    return {
      panel: box(panel), list: box(list), notices: box(notices),
      listScroll: scrollInfo(list), noticeScroll: scrollInfo(notices),
      panelScroll: scrollInfo(panel),
      panelPosition: panel === null ? null : getComputedStyle(panel).position,
    };
  });
  console.log('GEOM', JSON.stringify(info));
  const sample = () => page.evaluate(() => {
    const pick = (sel) => { const n = document.querySelector(sel); return n === null ? null : Math.round(n.scrollTop); };
    const outer = [...document.querySelectorAll('div')].filter((n) => {
      const s = getComputedStyle(n);
      return (s.overflowY === 'auto' || s.overflowY === 'scroll') && n.scrollHeight > n.clientHeight + 4;
    }).map((n) => ({ cls: String(n.className).slice(0, 30), top: Math.round(n.scrollTop), h: Math.round(n.scrollHeight), client: Math.round(n.clientHeight) }));
    return { list: pick('.dsc-mp-list'), notices: pick('.dsc-mp-notices'), outer };
  });
  const listBox = info.list;
  await page.mouse.move(listBox.x + listBox.w / 2, listBox.y + listBox.h / 2);
  console.log('BEFORE_LIST', JSON.stringify(await sample()));
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(400);
  console.log('AFTER_LIST', JSON.stringify(await sample()));
  const nb = info.notices;
  await page.mouse.move(nb.x + nb.w / 2, nb.y + nb.h / 2);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(400);
  console.log('AFTER_NOTICES', JSON.stringify(await sample()));
  // move to a spot inside the panel but outside the two lists (e.g., header)
  await page.mouse.move(info.panel.x + 40, info.panel.y + 10);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(400);
  console.log('AFTER_HEADER', JSON.stringify(await sample()));
} finally { await browser.close(); }
