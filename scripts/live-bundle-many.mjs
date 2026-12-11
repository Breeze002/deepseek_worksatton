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
  return { count: list.length, aliases: list.map((row) => row.querySelector('.dsc-row-alias')?.textContent ?? '') };
});
const clickBundle = (index) => page.evaluate((i) => {
  const panel = document.querySelector('.dsc-member-panel');
  const list = [...panel.querySelectorAll('.dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
  list[i]?.querySelector('button[title="捆绑两个人"], button[title="Bundle two members"]')?.click();
}, index);
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const before = await rows();
  const mergedAt = before.aliases.findIndex((alias) => alias.includes(' + '));
  console.log('BEFORE', JSON.stringify(before), 'mergedAt', mergedAt);
  if (mergedAt < 0) { console.log('NO_BUNDLE'); process.exit(0); }
  await clickBundle(mergedAt);
  await page.waitForTimeout(400);
  const otherAt = before.aliases.findIndex((alias, index) => index !== mergedAt && !alias.includes(' + '));
  await clickBundle(otherAt);
  await page.waitForTimeout(1500);
  const after = await rows();
  console.log('AFTER', JSON.stringify(after));
  const first = await page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
  await press('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(1200);
  const next = await page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
  await press('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(1200);
  const third = await page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
  console.log('CYCLE', first.slice(0, 18), next.slice(0, 18), third.slice(0, 18));
} finally { await browser.close(); }
