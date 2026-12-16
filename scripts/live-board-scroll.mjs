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
  return best === null ? null : { top: Math.round(best.scrollTop), h: Math.round(best.scrollHeight) };
});
const key = (code, k, extra = {}) => page.evaluate(({ c, keyName, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: keyName, bubbles: true, ...e }));
}, { c: code, keyName: k, e: extra });
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await key('Digit0', '0', { altKey: true });
  await page.waitForTimeout(2000);
  // click each member row until a long conversation shows
  let chosen = null;
  const rowCount = await page.evaluate(() => [...document.querySelectorAll('.dsc-root .dsc-row')].length);
  for (let i = 0; i < rowCount && chosen === null; i += 1) {
    await key('Digit0', '0', { altKey: true });
    await page.waitForTimeout(1500);
    const alias = await page.evaluate((index) => {
      const rows = [...document.querySelectorAll('.dsc-root .dsc-row')];
      const row = rows[index];
      row?.querySelector('.dsc-row-main')?.click();
      return row === undefined ? null : (row.querySelector('.dsc-row-alias')?.textContent ?? '');
    }, i);
    await page.waitForTimeout(2000);
    const s = await findScroller();
    if (s !== null && s.h > 5000) chosen = { alias, h: s.h };
  }
  console.log('CHOSEN', JSON.stringify(chosen));
  if (chosen === null) { console.log('NO_TALL'); process.exit(0); }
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
  await key('Digit0', '0', { altKey: true });
  await page.waitForTimeout(1800);
  const onBoard = await page.evaluate((alias) => {
    const rows = [...document.querySelectorAll('.dsc-root .dsc-row')];
    const row = rows.find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '') === alias);
    row?.querySelector('.dsc-row-main')?.click();
    return row !== undefined;
  }, chosen.alias);
  await page.waitForTimeout(2500);
  const back = await findScroller();
  console.log('SCROLLED', JSON.stringify(scrolled), 'onBoardFound', onBoard, 'BACK', JSON.stringify(back));
  console.log('VERDICT', scrolled !== null && back !== null && Math.abs(back.top - scrolled.top) <= 80 ? 'scroll kept across the board panel ✓' : 'scroll lost / reset ✗');
} finally { await browser.close(); }
