import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const findScroller = () => page.evaluate(() => {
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
  return best === null ? null : { top: Math.round(best.scrollTop), h: Math.round(best.scrollHeight), v: Math.round(best.clientHeight) };
});
const clickText = (text) => page.evaluate((label) => {
  const button = [...document.querySelectorAll('button,[role="tab"]')].find((n) => n.getBoundingClientRect().width > 0 && (n.textContent ?? '').trim() === label);
  button?.click();
  return button !== undefined;
}, text);
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2200);
  for (let n = 1; n <= 3; n += 1) {
    await page.evaluate((i) => window.dispatchEvent(new KeyboardEvent('keydown', { code: `Digit${i}`, key: String(i), altKey: true, bubbles: true })), n);
    await page.waitForTimeout(1600);
    const s = await findScroller();
    if (s !== null && s.h > 4000) break;
  }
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
  await page.waitForTimeout(600);
  const scrolled = await findScroller();
  const toMemory = await clickText('Memory');
  await page.waitForTimeout(1800);
  const inMemory = await page.evaluate(() => ({ anchor: document.querySelector('.dsc-reading-anchor') !== null, memory: (document.body.innerText ?? '').includes('Memory') }));
  const toChat = await clickText('Chat');
  await page.waitForTimeout(2500);
  const back = await findScroller();
  console.log('SCROLLED', JSON.stringify(scrolled), 'toMemory', toMemory, 'inMemory', JSON.stringify(inMemory), 'toChat', toChat);
  console.log('BACK', JSON.stringify(back));
  console.log('VERDICT', scrolled !== null && back !== null && Math.abs(back.top - scrolled.top) <= 80 ? 'scroll kept across the Memory view ✓' : 'scroll lost / reset ✗');
} finally { await browser.close(); }
