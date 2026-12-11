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
  await page.waitForTimeout(6000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((n) => n.querySelector('button[title="Rename"], button[title="重命名"]'));
    const button = row?.querySelector('button[title="Rename"], button[title="重命名"]');
    return { found: button !== undefined, disabled: button?.disabled ?? null };
  });
  await page.evaluate(() => {
    window.__samples = [];
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((n) => n.querySelector('button[title="Rename"], button[title="重命名"]'));
    row?.querySelector('button[title="Rename"], button[title="重命名"]')?.click();
    for (let i = 0; i < 12; i += 1) {
      window.__samples.push(`${i * 50}:${document.querySelectorAll('.dsc-row-rename').length}`);
    }
  });
  await page.waitForTimeout(400);
  const samples = await page.evaluate(() => {
    const out = [];
    for (let i = 0; i < 8; i += 1) { out.push(`${document.querySelectorAll('.dsc-row-rename').length}`); }
    return out;
  });
  console.log('BUTTON', JSON.stringify(info));
  console.log('NOW', JSON.stringify(samples), 'inputs:', await page.evaluate(() => document.querySelectorAll('.dsc-row-rename').length));
} finally { await browser.close(); }
