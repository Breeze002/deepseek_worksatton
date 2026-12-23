import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await context.newPage();
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const sid = await page.evaluate(() => window.__sessionCards.groups()[0].members[0].sessionId);
  await page.evaluate((id) => window.__sessionCards.openSession(id), sid);
  await page.waitForTimeout(2500);
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2000);
  console.log('LOOK', JSON.stringify(await page.evaluate(() => {
    const area = document.querySelector('.dsc-notepad-text');
    const wrap = document.querySelector('.dsc-notepad');
    const cs = area === null ? null : getComputedStyle(area);
    const ws = wrap === null ? null : getComputedStyle(wrap);
    return {
      noteColor: ws?.color ?? null, noteFont: ws?.fontSize ?? null,
      areaColor: cs?.color ?? null, areaFont: cs?.fontSize ?? null,
      placeholder: cs?.getPropertyValue('color') ?? null,
      scheme: document.documentElement.dataset.dsThemeSource ?? null,
    };
  })));
  // real clipboard image → Ctrl+V inside the textarea
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 60; canvas.height = 40;
    const c = canvas.getContext('2d');
    c.fillStyle = '#c04040'; c.fillRect(0, 0, 60, 40);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  });
  await page.click('.dsc-notepad-text');
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(2500);
  console.log('PASTE', JSON.stringify(await page.evaluate(() => ({
    images: document.querySelectorAll('.dsc-notepad-image').length,
    areas: [...document.querySelectorAll('.dsc-notepad-text')].map((n) => n.value),
    error: document.querySelector('.dsc-notepad-error')?.textContent ?? '',
  }))));
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 30; canvas.height = 20;
    const c = canvas.getContext('2d');
    c.fillStyle = '#4040c0'; c.fillRect(0, 0, 30, 20);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  });
  await page.click('.dsc-notepad-btn');
  await page.waitForTimeout(2500);
  console.log('PASTE_BUTTON', JSON.stringify(await page.evaluate(() => ({
    images: document.querySelectorAll('.dsc-notepad-image').length,
    error: document.querySelector('.dsc-notepad-error')?.textContent ?? '',
  }))));
} finally { await browser.close(); }
