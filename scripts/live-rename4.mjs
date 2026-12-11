import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
let answer = null;
page.on('dialog', async (dialog) => {
  await dialog.accept(answer ?? '');
});
const aliasOfFirst = () => page.evaluate(() => {
  const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((n) => n.querySelector('button[title="Rename"], button[title="重命名"]'));
  return row?.querySelector('.dsc-row-alias')?.textContent ?? '';
});
const clickRename = async () => {
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((n) => n.querySelector('button[title="Rename"], button[title="重命名"]'));
    row?.querySelector('button[title="Rename"], button[title="重命名"]')?.click();
  });
};
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  const before = await aliasOfFirst();
  answer = '探针改名测试';
  await clickRename();
  await page.waitForTimeout(2500);
  const renamed = await aliasOfFirst();
  answer = before;
  await clickRename();
  await page.waitForTimeout(2500);
  const restored = await aliasOfFirst();
  console.log('BEFORE', JSON.stringify(before));
  console.log('RENAMED', JSON.stringify(renamed));
  console.log('RESTORED', JSON.stringify(restored));
  console.log('VERDICT', renamed === '探针改名测试' && restored === before ? 'rename works end to end ✓' : 'rename did not stick ✗');
} finally { await browser.close(); }
