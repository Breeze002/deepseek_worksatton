import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
const rows = () => page.evaluate(() => {
  const panel = document.querySelector('.dsc-member-panel');
  const list = panel === null ? [] : [...panel.querySelectorAll('.dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
  return { count: list.length, aliases: list.map((row) => row.querySelector('.dsc-row-alias')?.textContent ?? ''), blankButtons: list.map((row) => row.querySelector('button[title="捆绑一个空白对话"], button[title="Bundle a blank conversation"]') !== null) };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const before = await rows();
  console.log('BEFORE', JSON.stringify(before));
  const clicked = await page.evaluate(() => {
    const panel = document.querySelector('.dsc-member-panel');
    const row = [...panel.querySelectorAll('.dsc-row')].find((entry) => !entry.textContent.includes('Group chat') && !(entry.querySelector('.dsc-row-alias')?.textContent ?? '').includes(' + '));
    const button = row?.querySelector('button[title="捆绑一个空白对话"], button[title="Bundle a blank conversation"]');
    button?.click();
    return button !== undefined;
  });
  await page.waitForTimeout(5000);
  console.log('CLICKED', clicked);
  console.log('AFTER', JSON.stringify(await rows()));
} finally { await browser.close(); }
