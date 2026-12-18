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
const snap = () => page.evaluate(() => {
  const row = document.querySelector('.dsc-mp-notices .dsc-notice');
  return {
    count: document.querySelectorAll('.dsc-mp-notices .dsc-notice').length,
    cls: row === null ? '' : row.className,
    bg: row === null ? '' : getComputedStyle(row).backgroundColor,
    selected: document.querySelector('.dsc-notice.is-selected') === null ? null : {
      outline: getComputedStyle(document.querySelector('.dsc-notice.is-selected')).outlineColor,
      bg: getComputedStyle(document.querySelector('.dsc-notice.is-selected')).backgroundColor,
      badge: getComputedStyle(document.querySelector('.dsc-notice-index')).backgroundColor,
    },
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2200);
  const info = await page.evaluate(() => {
    const groups = window.__sessionCards.groups();
    let blank = null; let other = null;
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
    const s = await snap();
    if (s.count > 0 && s.cls.includes('is-done')) break;
  }
  console.log('DONE', JSON.stringify(await snap(), null, 1));
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(500);
  console.log('MODE', JSON.stringify(await snap(), null, 1));
  await key('KeyI', 'i', { altKey: true });
} finally { await browser.close(); }
