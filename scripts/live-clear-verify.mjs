import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const errors = [];
page.on('pageerror', (error) => errors.push(String(error).slice(0, 200)));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? '') === 'New session in huifeng.yan');
    button?.click();
  });
  await page.waitForTimeout(3000);
  const scratch = await page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
  await page.click('[data-composer-input]');
  await page.keyboard.type('/clear', { delay: 60 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(8000);
  const after = await page.evaluate(() => {
    const composer = document.querySelector('[data-composer-input]');
    const text = (document.body.innerText ?? '').replace(/\s+/g, ' ');
    return {
      current: window.__sessionCards?.currentSessionId?.() ?? '',
      composerPresent: composer !== null,
      editable: composer?.getAttribute('contenteditable') === 'true',
      focused: document.activeElement === composer,
      bodyChars: text.length,
      gateButton: document.querySelector('button[title="Choose workspace"]') !== null,
      sample: text.slice(0, 180),
    };
  });
  console.log('SCRATCH', scratch);
  console.log('AFTER', JSON.stringify(after));
  console.log('ERRORS', JSON.stringify(errors.slice(0, 3)));
} finally { await browser.close(); }
