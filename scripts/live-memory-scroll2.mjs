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
  const ab = anchor.getBoundingClientRect();
  const candidates = [...document.querySelectorAll('div')].filter((n) => {
    if (n.closest('.dsc-member-panel') !== null) return false;
    if (n.scrollHeight <= n.clientHeight + 24 || n.clientHeight < 200) return false;
    const s = getComputedStyle(n);
    if (s.overflowY !== 'auto' && s.overflowY !== 'scroll') return false;
    const b = n.getBoundingClientRect();
    return b.width >= Math.max(360, window.innerWidth * 0.5) && b.top >= ab.top;
  }).sort((a, b) => b.clientHeight - a.clientHeight);
  const node = candidates[0];
  if (node === undefined) return null;
  window.__probeScroller = node;
  return { top: Math.round(node.scrollTop), h: Math.round(node.scrollHeight), v: Math.round(node.clientHeight), flow: node.querySelector('[data-slot="conversation.chat.flow"]') !== null };
});
const setTop = (value) => page.evaluate((v) => {
  const node = window.__probeScroller;
  if (node !== null && node !== undefined && node.isConnected === true) node.scrollTop = v;
  return node === undefined ? null : { top: Math.round(node.scrollTop), h: Math.round(node.scrollHeight) };
}, value);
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
  for (let n = 1; n <= 5; n += 1) {
    await page.evaluate((i) => window.dispatchEvent(new KeyboardEvent('keydown', { code: `Digit${i}`, key: String(i), altKey: true, bubbles: true })), n);
    await page.waitForTimeout(1800);
    const s = await findScroller();
    if (s !== null && s.flow === true && s.h > 6000) break;
  }
  const s0 = await findScroller();
  if (s0 === null || s0.flow !== true) { console.log('NO_CHAT_SCROLLER'); process.exit(0); }
  const target = Math.round((s0.h - s0.v) * 0.4);
  await setTop(target);
  await page.waitForTimeout(600);
  const at = await findScroller();
  await clickText('Memory');
  await page.waitForTimeout(1800);
  const inMemory = await findScroller();
  await setTop(200); // scroll the memory view
  await page.waitForTimeout(500);
  await setTop(0);
  await page.waitForTimeout(500);
  await clickText('Chat');
  await page.waitForTimeout(2500);
  const back = await findScroller();
  console.log('TARGET', target, 'CHAT', JSON.stringify(at), 'MEMORY', JSON.stringify(inMemory));
  console.log('BACK', JSON.stringify(back));
  console.log('VERDICT', back !== null && back.flow === true && Math.abs(back.top - at.top) <= 80 ? 'chat scroll kept after scrolling the Memory view ✓' : 'chat scroll lost ✗');
} finally { await browser.close(); }
