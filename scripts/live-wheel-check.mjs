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
  console.log(JSON.stringify(await page.evaluate(() => {
    const target = document.querySelector('.dsc-mp-list')?.querySelector('.dsc-row') ?? document.querySelector('.dsc-mp-list');
    let bubbled = false;
    const bubble = () => { bubbled = true; };
    document.addEventListener('wheel', bubble);
    const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100 });
    target?.dispatchEvent(event);
    document.removeEventListener('wheel', bubble);
    return {
      hasTarget: target !== null,
      inPanel: target?.closest('.dsc-member-panel') !== null,
      inList: target?.closest('.dsc-mp-list') !== null,
      defaultPrevented: event.defaultPrevented,
      bubbled,
    };
  })));
} finally { await browser.close(); }
