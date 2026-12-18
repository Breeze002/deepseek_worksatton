import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const snap = () => page.evaluate(() => [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].map((n) => ({
  cls: n.className.replace('dsc-notice ', '').replace('is-selected', '').trim(),
  text: (n.querySelector('.dsc-notice-alias')?.textContent ?? '').trim(),
  session: n.getAttribute('data-notice-session'),
})));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2200);
  const info = await page.evaluate(() => {
    const groups = window.__sessionCards.groups();
    let blank = null;
    let other = null;
    for (const g of groups) for (const m of g.members ?? []) {
      if (blank === null && / 空白$/.test(m.alias)) blank = m;
      if (other === null && !/ 空白$/.test(m.alias)) other = m;
    }
    return { blank, other };
  });
  console.log('BLANK', info.blank?.alias, 'OTHER', info.other?.alias);
  if (info.blank === null || info.other === null) process.exit(0);
  await page.evaluate((id) => window.__sessionCards.openSession(id), info.blank.sessionId);
  await page.waitForTimeout(2500);
  await page.click('[data-composer-input]');
  await page.keyboard.type('请只回复：ok');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  // leave the conversation so the finished notice is unread
  await page.evaluate((id) => window.__sessionCards.openSession(id), info.other.sessionId);
  let unread = null;
  for (let i = 0; i < 30; i += 1) {
    await page.waitForTimeout(1500);
    const list = await snap();
    const done = list.find((n) => n.session === info.blank.sessionId && n.cls.includes('is-done'));
    if (done !== undefined) { unread = done; break; }
  }
  console.log('UNREAD', JSON.stringify(unread));
  // come back: read, still listed
  await page.evaluate((id) => window.__sessionCards.openSession(id), info.blank.sessionId);
  await page.waitForTimeout(2500);
  const list = await snap();
  const done = list.find((n) => n.session === info.blank.sessionId && n.cls.includes('is-done'));
  console.log('AFTER_VISIT', JSON.stringify(done), 'LISTED', done !== undefined);
  console.log('VERDICT', unread !== null && unread.cls.includes('is-unread') && done !== undefined && done.cls.includes('is-read') ? 'done: unread -> read, stays ✓' : 'unexpected ✗');
} finally { await browser.close(); }
