import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (typeof AbortSignal.any !== 'function') AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
const snap = () => page.evaluate(() => ({
  panel: document.querySelector('.dsc-btw') !== null,
  owner: document.querySelector('.dsc-btw-root')?.getAttribute('data-btw-session') ?? null,
  current: window.__sessionCards?.currentSessionId?.() ?? null,
  threads: document.querySelectorAll('.dsc-btw-item').length,
  answers: [...document.querySelectorAll('.dsc-btw-answer')].map((n) => (n.textContent ?? '').slice(0, 20)),
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2000);
  await press('KeyB', 'b', { ctrlKey: true, altKey: true });
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const input = document.querySelector('.dsc-btw-input');
    const setValue = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setValue.call(input, '只回两个字：记住');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(25000);
  const before = await snap();
  await press('Digit2', '2', { altKey: true });
  await page.waitForTimeout(2500);
  const away = await snap();
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const back = await snap();
  console.log('BEFORE', JSON.stringify(before));
  console.log('AWAY  ', JSON.stringify(away));
  console.log('BACK  ', JSON.stringify(back));
  console.log('VERDICT', back.threads === before.threads && back.panel === true ? 'content survives the switch ✓' : 'content lost ✗');
} finally { await browser.close(); }
