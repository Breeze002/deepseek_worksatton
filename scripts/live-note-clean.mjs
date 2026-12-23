import { chromium } from 'playwright';
const url = process.argv[2];
let sid = process.argv[3];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  if (sid === 'blank') sid = await page.evaluate(() => { for (const g of window.__sessionCards.groups()) for (const m of g.members ?? []) if (/ 空白$/.test(m.alias)) return m.sessionId; return null; });
  if (sid === undefined || sid === '' || sid === null) sid = await page.evaluate(() => window.__sessionCards.groups()[0].members[0].sessionId);
  console.log('SID', sid);
  await page.evaluate((id) => window.__sessionCards.openSession(id), sid);
  await page.waitForTimeout(3000);
  if (await page.evaluate(() => document.querySelector('.dsc-notepad') === null)) {
    await page.keyboard.press('Alt+KeyO');
    await page.waitForTimeout(2000);
  }
  for (let i = 0; i < 4; i += 1) {
    await page.evaluate(() => document.querySelector('.dsc-notepad-image-remove')?.click());
    await page.waitForTimeout(300);
  }
  for (let i = 0; i < 4; i += 1) {
    await page.evaluate(() => {
      const areas = [...document.querySelectorAll('.dsc-notepad-text')];
      const area = areas.find((node) => node.value.length > 0);
      if (area === undefined) return;
      const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setValue.call(area, '');
      area.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(1500);
  console.log(JSON.stringify(await page.evaluate(() => ({
    areas: [...document.querySelectorAll('.dsc-notepad-text')].map((n) => n.value),
    images: document.querySelectorAll('.dsc-notepad-image').length,
    status: document.querySelector('.dsc-notepad-status')?.textContent ?? '',
  }))));
} finally { await browser.close(); }
