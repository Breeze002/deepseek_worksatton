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
const view = () => page.evaluate(() => ({
  current: window.__sessionCards.currentSessionId().slice(0, 22),
  anchor: document.querySelector('.dsc-reading-anchor') !== null,
  composer: document.querySelector('[data-composer-input]') !== null || document.querySelector('[contenteditable="true"]') !== null,
  bodyText: (document.body.innerText ?? '').slice(0, 120).replace(/\n/g, ' | '),
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  console.log('START', JSON.stringify(await view()));
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')];
    const row = rows.find((r) => r.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]') !== null);
    row?.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]')?.click();
  });
  await page.waitForTimeout(4000);
  await key('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(3000);
  console.log('RIGHT', JSON.stringify(await view()));
  await key('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(2500);
  console.log('RIGHT2', JSON.stringify(await view()));
} finally { await browser.close(); }
