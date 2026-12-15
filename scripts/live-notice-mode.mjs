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
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const before = await page.evaluate(() => ({
    current: window.__sessionCards.currentSessionId(),
    notices: [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].map((n) => ({ session: n.getAttribute('data-notice-session'), text: n.textContent.trim().slice(0, 30) })),
  }));
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(600);
  const mode = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-notice')].map((n) => ({ badge: n.querySelector('.dsc-notice-index')?.textContent ?? '', session: n.getAttribute('data-notice-session'), selected: n.classList.contains('is-selected') }));
    return { badges: rows.map((r) => r.badge), hint: document.querySelector('.dsc-mp-notices-hint')?.textContent ?? '', one: rows.find((r) => r.badge === '1')?.session ?? '', selected: rows.filter((r) => r.selected).map((r) => r.session) };
  });
  const target = mode.one;
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({
    current: window.__sessionCards.currentSessionId(),
    badges: document.querySelectorAll('.dsc-notice-index').length,
    notices: document.querySelectorAll('.dsc-notice').length,
    selected: [...document.querySelectorAll('.dsc-notice.is-selected')].map((n) => n.getAttribute('data-notice-session')),
  }));
  console.log('BEFORE', JSON.stringify(before));
  console.log('MODE', JSON.stringify(mode));
  console.log('AFTER', JSON.stringify(after), 'target', target.slice(0, 22));
  console.log('VERDICT', after.current === target ? 'Alt+1 picked the numbered notice' : 'wrong target');
} finally { await browser.close(); }
