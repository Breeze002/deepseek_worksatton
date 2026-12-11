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
const info = () => page.evaluate(() => {
  const anchor = document.querySelector('.dsc-reading-anchor');
  if (anchor === null) return null;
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
  return best === null ? null : { top: Math.round(best.scrollTop), h: Math.round(best.scrollHeight), v: Math.round(best.clientHeight) };
});
const scrollTo = (fraction) => page.evaluate((f) => {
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
  if (best !== null) best.scrollTop = Math.round((best.scrollHeight - best.clientHeight) * f);
}, fraction);
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  const heights = [];
  for (let n = 1; n <= 4; n += 1) {
    await press(`Digit${n}`, String(n), { altKey: true });
    await page.waitForTimeout(2500);
    heights.push({ n, ...(await info()) });
  }
  console.log('HEIGHTS', JSON.stringify(heights));
  const tall = heights.filter((entry) => entry.h > entry.v + 300).sort((a, b) => b.h - a.h)[0];
  if (tall === undefined) { console.log('NO_TALL'); process.exit(0); }
  await press(`Digit${tall.n}`, String(tall.n), { altKey: true });
  await page.waitForTimeout(2000);
  await scrollTo(0.5);
  await page.waitForTimeout(700);
  const scrolled = await info();
  const other = tall.n === 1 ? 2 : 1;
  await press(`Digit${other}`, String(other), { altKey: true });
  await page.waitForTimeout(2000);
  await press(`Digit${tall.n}`, String(tall.n), { altKey: true });
  const samples = [];
  for (let i = 0; i < 6; i += 1) {
    await page.waitForTimeout(400);
    samples.push(await info());
  }
  console.log('TALL', tall.n, 'SCROLLED', JSON.stringify(scrolled));
  console.log('BACK', JSON.stringify(samples));
} finally { await browser.close(); }
