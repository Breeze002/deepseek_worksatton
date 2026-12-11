import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const errors = [];
page.on('pageerror', (error) => errors.push(String(error).slice(0, 160)));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text().slice(0, 160)); });
const snap = () => page.evaluate(() => {
  const text = (document.body.innerText ?? '').replace(/\s+/g, ' ').trim();
  const visible = [...document.querySelectorAll('button,[role="combobox"],select')]
    .filter((node) => node.getBoundingClientRect().width > 0)
    .map((node) => (node.getAttribute('title') ?? node.getAttribute('aria-label') ?? node.textContent ?? '').trim())
    .filter((label) => label.length > 0 && label.length < 40)
    .slice(0, 24);
  return {
    current: window.__sessionCards?.currentSessionId?.() ?? '',
    composer: document.querySelectorAll('[data-composer-input]').length,
    focused: document.activeElement?.matches?.('[data-composer-input]') ?? false,
    bodyChars: text.length,
    hasMain: document.querySelector('main') !== null,
    labels: visible,
    sample: text.slice(0, 220),
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? b.getAttribute('aria-label') ?? '') === 'New session');
    button?.click();
  });
  await page.waitForTimeout(3000);
  const before = await snap();
  await page.click('[data-composer-input]');
  await page.keyboard.type('/clear', { delay: 50 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(5000);
  const after = await snap();
  console.log('BEFORE', JSON.stringify(before));
  console.log('AFTER ', JSON.stringify(after));
  console.log('ERRORS', JSON.stringify(errors.slice(0, 5)));
} finally { await browser.close(); }
