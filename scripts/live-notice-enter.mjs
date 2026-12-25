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
const noticeIds = () => page.evaluate(() => [...document.querySelectorAll('.dsc-notice')].map((n) => n.getAttribute('data-notice-session')));
const selectedId = () => page.evaluate(() => document.querySelector('.dsc-notice.is-selected')?.getAttribute('data-notice-session') ?? null);
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2200);
  let ids = await noticeIds();
  console.log('INITIAL', JSON.stringify(ids));
  if (ids.length < 2) {
    const blanks = await page.evaluate(() => {
      const out = [];
      for (const g of window.__sessionCards.groups()) for (const m of g.members ?? []) if (/ 空白$/.test(m.alias) && out.length < 2) out.push(m.sessionId);
      return out;
    });
    const other = await page.evaluate(() => {
      for (const g of window.__sessionCards.groups()) for (const m of g.members ?? []) if (!/ 空白$/.test(m.alias)) return m.sessionId;
      return null;
    });
    for (const sid of blanks) {
      await page.evaluate((id) => window.__sessionCards.openSession(id), sid);
      await page.waitForTimeout(2200);
      await page.click('[data-composer-input]');
      await page.keyboard.type('请只回复：ok');
      await page.waitForTimeout(250);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(700);
      await page.evaluate((id) => window.__sessionCards.openSession(id), other);
      await page.waitForTimeout(800);
    }
    await key('Digit1', '1', { altKey: true });
    await page.waitForTimeout(2000);
    for (let i = 0; i < 20; i += 1) {
      await page.waitForTimeout(800);
      ids = await noticeIds();
      if (ids.length >= 2) break;
    }
    console.log('CREATED', JSON.stringify(ids));
  }
  if (ids.length < 2) { console.log('NOT_ENOUGH_NOTICES'); process.exit(0); }
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(400);
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(300);
  const before = await page.evaluate(() => ({
    selected: document.querySelector('.dsc-notice.is-selected')?.getAttribute('data-notice-session') ?? null,
    active: document.activeElement?.className ?? document.activeElement?.tagName ?? null,
    isNotice: document.activeElement?.classList?.contains('dsc-notice') === true,
    current: window.__sessionCards.currentSessionId(),
  }));
  console.log('BEFORE_ENTER', JSON.stringify(before));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({
    current: window.__sessionCards.currentSessionId(),
    active: document.activeElement?.className ?? document.activeElement?.tagName ?? null,
  }));
  console.log('AFTER_ENTER', JSON.stringify(after), 'opened=', after.current === before.selected);
  console.log('KEPT', JSON.stringify(await page.evaluate(() => ({
    notices: document.querySelectorAll('.dsc-notice').length,
    badges: document.querySelectorAll('.dsc-notice-index').length,
  }))));
} finally { await browser.close(); }
