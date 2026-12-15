import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  const before = await page.evaluate(() => ({
    current: window.__sessionCards.currentSessionId(),
    title: document.querySelector('.dsc-mp-title')?.textContent ?? '',
    notices: [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].map((n) => ({ text: n.textContent.trim().slice(0, 60), session: n.getAttribute('data-notice-session'), cls: n.className.includes('waiting') ? 'waiting' : n.className.includes('done') ? 'done' : 'running' })),
  }));
  console.log('BEFORE', JSON.stringify(before));
  const target = before.notices.find((n) => n.cls === 'waiting') ?? before.notices[0];
  if (target !== undefined) {
    await page.evaluate((session) => {
      const node = [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].find((n) => n.getAttribute('data-notice-session') === session);
      node?.click();
    }, target.session);
    await page.waitForTimeout(3500);
    const after = await page.evaluate(() => ({
      current: window.__sessionCards.currentSessionId(),
      title: document.querySelector('.dsc-mp-title')?.textContent ?? '',
      notices: [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].map((n) => n.textContent.trim().slice(0, 40)),
    }));
    console.log('AFTER', JSON.stringify(after));
    console.log('VERDICT', after.current === target.session ? 'clicking a notice switched to its conversation ✓' : 'no switch ✗');
  }
} finally { await browser.close(); }
