import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const candidates = () => page.evaluate(() => {
  const anchor = document.querySelector('.dsc-reading-anchor');
  const out = [];
  if (anchor !== null) {
    const ab = anchor.getBoundingClientRect();
    for (const node of document.querySelectorAll('div')) {
      if (node.closest('.dsc-member-panel') !== null) continue;
      if (node.scrollHeight <= node.clientHeight + 24) continue;
      if (node.clientHeight < 200) continue;
      const s = getComputedStyle(node);
      if (s.overflowY !== 'auto' && s.overflowY !== 'scroll') continue;
      const b = node.getBoundingClientRect();
      if (b.width < Math.max(360, window.innerWidth * 0.5)) continue;
      if (b.top < ab.top) continue;
      out.push({ cls: String(node.className).slice(0, 50), top: Math.round(b.top), h: Math.round(b.height), sh: Math.round(node.scrollHeight), st: Math.round(node.scrollTop), ch: Math.round(node.clientHeight) });
    }
  }
  return { anchor: anchor !== null, anchorTop: anchor === null ? null : Math.round(anchor.getBoundingClientRect().top), candidates: out };
});
const clickText = (text) => page.evaluate((label) => {
  const b = [...document.querySelectorAll('button,[role="tab"]')].find((n) => n.getBoundingClientRect().width > 0 && (n.textContent ?? '').trim() === label);
  b?.click();
  return b !== undefined;
}, text);
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2200);
  for (let n = 1; n <= 4; n += 1) {
    await page.evaluate((i) => window.dispatchEvent(new KeyboardEvent('keydown', { code: `Digit${i}`, key: String(i), altKey: true, bubbles: true })), n);
    await page.waitForTimeout(1600);
    const c = await candidates();
    if (c.candidates.length > 0 && c.candidates[0].sh > 8000) break;
  }
  console.log('CHAT', JSON.stringify(await candidates()));
  await clickText('Memory');
  await page.waitForTimeout(1800);
  console.log('MEMORY', JSON.stringify(await candidates()));
  await clickText('Chat');
  await page.waitForTimeout(2500);
  console.log('BACK', JSON.stringify(await candidates()));
} finally { await browser.close(); }
