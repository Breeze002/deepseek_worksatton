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
const state = () => page.evaluate(() => ({ board: document.querySelector('.dsc-root') !== null, anchor: document.querySelector('.dsc-reading-anchor') !== null, current: window.__sessionCards.currentSessionId().slice(0, 22) }));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.__sessionCards.openSession(window.__sessionCards.currentSessionId()));
  await page.waitForTimeout(2500);
  const heights = [];
  for (let n = 1; n <= 4; n += 1) {
    await key(`Digit${n}`, String(n), { altKey: true });
    await page.waitForTimeout(1800);
    const s = await findScroller();
    heights.push({ n, h: s?.h ?? null, v: null, current: (await state()).current });
  }
  const tall = heights.filter((e) => e.h !== null).sort((a, b) => b.h - a.h)[0];
  console.log('HEIGHTS', JSON.stringify(heights));
  if (tall === undefined) { console.log('NO_SCROLLER'); process.exit(0); }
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
  const scrolled = await findScroller();
  console.log('SCROLLED', JSON.stringify(scrolled), JSON.stringify(await state()));
  await key('Digit0', '0', { altKey: true });
  await page.waitForTimeout(2000);
  console.log('ON_BOARD', JSON.stringify(await state()), JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.dsc-root .dsc-row')].map((r) => r.textContent.trim().slice(0, 30)))));
  // click the same member row in the board to come back to the conversation
  await page.evaluate((sessionId) => {
    const groups = window.__sessionCards.groups();
    let alias = null;
    for (const g of groups) for (const m of g.members ?? []) if (m.sessionId === sessionId) alias = m.alias;
    const row = [...document.querySelectorAll('.dsc-root .dsc-row')].find((r) => alias !== null && r.textContent.includes(alias));
    row?.querySelector('.dsc-row-main')?.click();
  }, tall.current);
  await page.waitForTimeout(2500);
  const back = await findScroller();
  console.log('BACK', JSON.stringify(await state()), JSON.stringify(back));
  console.log('VERDICT', scrolled !== null && back !== null && Math.abs(back.top - scrolled.top) <= 60 ? 'scroll kept across the panel switch ✓' : 'scroll lost / reset ✗');
} finally { await browser.close(); }
