import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
const scrollerInfo = () => page.evaluate(() => {
  const anchor = document.querySelector('.dsc-reading-anchor');
  if (anchor === null) return { found: false };
  const anchorBox = anchor.getBoundingClientRect();
  let best = null;
  for (const node of document.querySelectorAll('div')) {
    if (node.closest('.dsc-member-panel') !== null) continue;
    if (node.scrollHeight <= node.clientHeight + 4) continue;
    if (node.clientHeight < 200) continue;
    const style = getComputedStyle(node);
    if (!['auto', 'scroll', 'overlay'].includes(style.overflowY)) continue;
    const box = node.getBoundingClientRect();
    if (box.width < 360 || box.top < anchorBox.top) continue;
    if (best === null || node.clientHeight > best.clientHeight) best = node;
  }
  if (best === null) return { found: false };
  return { found: true, top: Math.round(best.scrollTop), height: Math.round(best.scrollHeight), view: Math.round(best.clientHeight) };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const before = await scrollerInfo();
  await page.evaluate(() => {
    const anchor = document.querySelector('.dsc-reading-anchor');
    const anchorBox = anchor.getBoundingClientRect();
    let best = null;
    for (const node of document.querySelectorAll('div')) {
      if (node.closest('.dsc-member-panel') !== null) continue;
      if (node.scrollHeight <= node.clientHeight + 4 || node.clientHeight < 200) continue;
      const style = getComputedStyle(node);
      if (!['auto', 'scroll', 'overlay'].includes(style.overflowY)) continue;
      const box = node.getBoundingClientRect();
      if (box.width < 360 || box.top < anchorBox.top) continue;
      if (best === null || node.clientHeight > best.clientHeight) best = node;
    }
    if (best !== null) best.scrollTop = Math.round(best.scrollHeight * 0.5);
  });
  await page.waitForTimeout(800);
  const scrolled = await scrollerInfo();
  await press('Digit2', '2', { altKey: true });
  await page.waitForTimeout(2500);
  const away = await scrollerInfo();
  await press('Digit1', '1', { altKey: true });
  const samples = [];
  for (const wait of [200, 600, 1200, 2500]) {
    await page.waitForTimeout(wait === 200 ? 200 : 400);
    samples.push({ at: wait, ...(await scrollerInfo()) });
  }
  console.log('BEFORE', JSON.stringify(before));
  console.log('SCROLLED', JSON.stringify(scrolled));
  console.log('AWAY', JSON.stringify(away));
  console.log('BACK', JSON.stringify(samples));
} finally { await browser.close(); }
