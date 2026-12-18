import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const order = () => page.evaluate(() => [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].map((n) => `${n.className.replace('dsc-notice ', '').trim()} | ${(n.querySelector('.dsc-notice-alias')?.textContent ?? '').trim()}`));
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
  if (info.blank === null || info.other === null) { console.log('NO_MEMBERS'); process.exit(0); }
  await page.evaluate((id) => window.__sessionCards.openSession(id), info.blank.sessionId);
  await page.waitForTimeout(2500);
  await page.click('[data-composer-input]');
  await page.keyboard.type('请只回复：ok');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await page.evaluate((id) => window.__sessionCards.openSession(id), info.other.sessionId);
  for (let i = 0; i < 30; i += 1) {
    await page.waitForTimeout(1500);
    const list = await order();
    if (list.some((row) => row.includes('is-done') && row.includes('is-unread'))) break;
  }
  console.log('BLANK', info.blank.alias);
  console.log('ORDER', JSON.stringify(await order(), null, 1));
} finally { await browser.close(); }
