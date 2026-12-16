import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const snap = () => page.evaluate(() => ({
  current: window.__sessionCards.currentSessionId().slice(0, 22),
  cover: document.querySelector('.dsc-member-panel') !== null,
  notices: [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].map((n) => `${n.className.replace('dsc-notice ', '').replace('is-selected', '').trim()}:${(n.querySelector('.dsc-notice-alias')?.textContent ?? '').trim()}`),
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const blank = await page.evaluate(() => {
    const groups = window.__sessionCards.groups();
    for (const g of groups) for (const m of g.members ?? []) if (m.alias === 'C906部分主管 空白') return m.sessionId;
    return null;
  });
  console.log('BLANK', blank?.slice(0, 22));
  if (blank === null) process.exit(0);
  await page.evaluate((id) => window.__sessionCards.openSession(id), blank);
  await page.waitForTimeout(2500);
  console.log('OPENED', JSON.stringify(await snap()));
  const composer = await page.evaluate(() => {
    const node = document.querySelector('[data-composer-input]') ?? document.querySelector('[contenteditable="true"]') ?? document.querySelector('textarea');
    return node === null ? null : { tag: node.tagName, editable: node.getAttribute('contenteditable'), cls: String(node.className).slice(0, 40) };
  });
  console.log('COMPOSER', JSON.stringify(composer));
  if (composer === null) process.exit(0);
  const selector = await page.evaluate(() => {
    const node = document.querySelector('[data-composer-input]');
    return node === null ? null : '[data-composer-input]';
  });
  if (selector === null) { console.log('NO_MARKER'); process.exit(0); }
  await page.click(selector);
  await page.keyboard.type('请只回复：ok');
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  console.log('SENT');
  let sawRunning = false;
  let sawDone = false;
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(2000);
    const s = await snap();
    if (s.notices.some((n) => n.startsWith('is-running'))) sawRunning = sawRunning || true;
    if (s.notices.some((n) => n.startsWith('is-done'))) { sawDone = true; console.log('DONE_AT', i, JSON.stringify(s)); break; }
    if (i % 5 === 0) console.log('T', i, JSON.stringify(s));
  }
  const final = await snap();
  console.log('FINAL', JSON.stringify(final));
  console.log('VERDICT', sawDone ? 'on-screen completion shows done notice ✓' : `no done notice (running seen: ${sawRunning}) ✗`);
} finally { await browser.close(); }
