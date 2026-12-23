import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const activeInfo = () => page.evaluate(() => {
  const active = document.activeElement;
  const areas = [...document.querySelectorAll('.dsc-notepad-text')];
  return {
    active: active?.className ?? active?.tagName ?? null,
    isTextarea: active?.tagName === 'TEXTAREA',
    value: active?.tagName === 'TEXTAREA' ? active.value : null,
    caret: active?.tagName === 'TEXTAREA' ? active.selectionStart : null,
    lastAreaIndex: areas.indexOf(active),
    areaCount: areas.length,
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const sid = await page.evaluate(() => {
    const groups = window.__sessionCards.groups();
    for (const g of groups) for (const m of g.members ?? []) if (/ 空白$/.test(m.alias)) return m.sessionId;
    return groups[0].members[0].sessionId;
  });
  await page.evaluate((id) => window.__sessionCards.openSession(id), sid);
  await page.waitForTimeout(2500);
  if (await page.evaluate(() => document.querySelector('.dsc-notepad') !== null)) {
    await page.keyboard.press('Alt+KeyO');
    await page.waitForTimeout(800);
  }
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2000);
  // fill the LAST text block and save with Ctrl+S
  await page.evaluate(() => {
    const areas = [...document.querySelectorAll('.dsc-notepad-text')];
    const area = areas[areas.length - 1];
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setValue.call(area, '第一行文字 末尾');
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.keyboard.press('Control+KeyS');
  await page.waitForTimeout(500);
  // close and reopen
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(800);
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2200);
  console.log('REOPEN', JSON.stringify(await activeInfo()));
} finally { await browser.close(); }
