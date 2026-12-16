import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const key = (code, k, extra = {}) => page.evaluate(({ c, keyName, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: keyName, bubbles: true, ...e }));
}, { c: code, keyName: k, e: extra });
const scroller = () => page.evaluate(() => {
  const anchor = document.querySelector('.dsc-reading-anchor');
  if (anchor === null) return null;
  const anchorBox = anchor.getBoundingClientRect();
  let best = null;
  for (const node of document.querySelectorAll('div')) {
    if (node.closest('.dsc-member-panel') !== null) continue;
    if (node.scrollHeight <= node.clientHeight + 4 || node.clientHeight < 200) continue;
    const style = getComputedStyle(node);
    if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') continue;
    const box = node.getBoundingClientRect();
    if (box.width < 360 || box.top < anchorBox.top) continue;
    if (best === null || node.clientHeight > best.clientHeight) best = node;
  }
  return best === null ? null : { top: Math.round(best.scrollTop), h: Math.round(best.scrollHeight), v: Math.round(best.clientHeight), hidden: best.offsetParent === null };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  // pick a session with enough history
  const heights = [];
  for (let n = 1; n <= 4; n += 1) {
    await key(`Digit${n}`, String(n), { altKey: true });
    await page.waitForTimeout(1800);
    heights.push({ n, ...(await scroller()) });
  }
  const tall = heights.filter((e) => e.h !== null && e.h > e.v + 1500).sort((a, b) => b.h - a.h)[0] ?? heights.filter((e) => e.h !== null).sort((a, b) => b.h - a.h)[0];
  console.log('HEIGHTS', JSON.stringify(heights.map((e) => ({ n: e.n, h: e.h, v: e.v }))));
  if (tall === undefined || tall.h === null) { console.log('NO_SCROLLER'); process.exit(0); }
  await key(`Digit${tall.n}`, String(tall.n), { altKey: true });
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const anchor = document.querySelector('.dsc-reading-anchor');
    const anchorBox = anchor.getBoundingClientRect();
    let best = null;
    for (const node of document.querySelectorAll('div')) {
      if (node.closest('.dsc-member-panel') !== null) continue;
      if (node.scrollHeight <= node.clientHeight + 4 || node.clientHeight < 200) continue;
      const style = getComputedStyle(node);
      if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') continue;
      const box = node.getBoundingClientRect();
      if (box.width < 360 || box.top < anchorBox.top) continue;
      if (best === null || node.clientHeight > best.clientHeight) best = node;
    }
    if (best !== null) best.scrollTop = Math.round((best.scrollHeight - best.clientHeight) * 0.4);
  });
  await page.waitForTimeout(700);
  const scrolled = await scroller();
  await key('Digit0', '0', { altKey: true });
  await page.waitForTimeout(2000);
  console.log('BOARD', JSON.stringify(await page.evaluate(() => ({ board: document.querySelector('.dsc-root') !== null, anchor: document.querySelector('.dsc-reading-anchor') !== null }))));
  await key(`Digit${tall.n}`, String(tall.n), { altKey: true });
  await page.waitForTimeout(2500);
  console.log('AFTER', JSON.stringify(await page.evaluate(() => ({ board: document.querySelector('.dsc-root') !== null, anchor: document.querySelector('.dsc-reading-anchor') !== null, current: window.__sessionCards.currentSessionId().slice(0, 22), cover: document.querySelector('.dsc-member-panel') !== null }))));
  const back = await scroller();
  console.log('TALL', tall.n, 'SCROLLED', JSON.stringify(scrolled));
  console.log('BACK', JSON.stringify(back));
  console.log('VERDICT', scrolled !== null && back !== null && Math.abs(back.top - scrolled.top) <= 60 ? 'scroll kept through the panel switch ✓' : 'scroll lost / reset ✗');
} finally { await browser.close(); }
