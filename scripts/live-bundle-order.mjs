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
  const picked = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')];
    const row = rows.find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').split(' + ').length >= 3
      && r.querySelector('button[title="Bundle order"], button[title="调整捆绑顺序"]') !== null);
    if (row === undefined) return null;
    const b = row.getBoundingClientRect();
    row.setAttribute('data-probe-row', '1');
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, alias: (row.querySelector('.dsc-row-alias')?.textContent ?? '').trim() };
  });
  console.log('PICKED', JSON.stringify(picked));
  if (picked === null) process.exit(0);
  await page.mouse.move(picked.x, picked.y);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const row = document.querySelector('[data-probe-row]');
    row?.querySelector('button[title="Bundle order"], button[title="调整捆绑顺序"]')?.click();
  });
  await page.waitForTimeout(800);
  const names = () => page.evaluate(() => [...document.querySelectorAll('.dsc-modal .dsc-bundle-name')].map((n) => n.textContent.trim()));
  console.log('MODAL', JSON.stringify(await names()));
  // move the last member up one place
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-modal .dsc-bundle-row')];
    rows.at(-1)?.querySelector('button[title="Move up"], button[title="上移"]')?.click();
  });
  await page.waitForTimeout(400);
  console.log('AFTER_UP', JSON.stringify(await names()));
  await page.evaluate(() => {
    const form = document.querySelector('.dsc-modal');
    form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({
    alias: (document.querySelector('[data-probe-row] .dsc-row-alias')?.textContent ?? '').trim(),
    modal: document.querySelector('.dsc-modal') !== null,
  }));
  console.log('AFTER_SAVE', JSON.stringify(after));
  console.log('VERDICT', after.alias !== picked.alias && after.modal === false ? 'the bundle order changed and the dialog closed ✓' : 'unexpected');
} finally { await browser.close(); }
