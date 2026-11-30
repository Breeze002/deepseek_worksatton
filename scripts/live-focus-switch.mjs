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
const snap = () => page.evaluate(() => {
  const active = document.activeElement;
  const describe = (node) => node === null || node === undefined
    ? 'none'
    : `${node.tagName}${node.className && typeof node.className === 'string' ? '.' + node.className.split(' ').slice(0, 2).join('.') : ''}${node.isContentEditable ? '[editable]' : ''}`;
  return {
    active: describe(active),
    activeInBtw: active?.closest?.('.dsc-btw') !== null && active?.closest?.('.dsc-btw') !== undefined,
    panel: document.querySelector('.dsc-btw') !== null,
    selectedCard: document.querySelector('.dsc-btw-item.is-selected') !== null,
    composer: document.querySelector('[data-composer-input]') !== null,
    composerFocused: active?.matches?.('[data-composer-input]') ?? false,
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2000);
  const s1 = await snap();
  await press('KeyB', 'b', { ctrlKey: true, altKey: true });
  await page.waitForTimeout(600);
  const opened = await snap();
  await press('Digit2', '2', { altKey: true });
  await page.waitForTimeout(2200);
  const s2 = await snap();
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2200);
  const back = await snap();
  console.log('S1    ', JSON.stringify(s1));
  console.log('OPENED', JSON.stringify(opened));
  console.log('S2    ', JSON.stringify(s2));
  console.log('BACK  ', JSON.stringify(back));
} finally { await browser.close(); }
