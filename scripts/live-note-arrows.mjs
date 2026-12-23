import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const state = () => page.evaluate(() => {
  const active = document.activeElement;
  const areas = [...document.querySelectorAll('.dsc-notepad-text')];
  return {
    index: areas.indexOf(active),
    count: areas.length,
    caret: active?.tagName === 'TEXTAREA' ? active.selectionStart : null,
    value: active?.tagName === 'TEXTAREA' ? active.value : null,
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
  if (await page.evaluate(() => document.querySelector('.dsc-notepad') === null)) {
    await page.keyboard.press('Alt+KeyO');
    await page.waitForTimeout(2000);
  }
  // fill the last text block with several lines, put the caret at the end
  await page.evaluate(() => {
    const areas = [...document.querySelectorAll('.dsc-notepad-text')];
    const area = areas[areas.length - 1];
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setValue.call(area, '第一行\n第二行\n第三行');
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const areas = [...document.querySelectorAll('.dsc-notepad-text')];
    const area = areas[areas.length - 1];
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
  });
  console.log('START', JSON.stringify(await state()));
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(200);
  console.log('UP2', JSON.stringify(await state()));
  // cross-block: caret at the start of the last block, press Up
  await page.evaluate(() => {
    const areas = [...document.querySelectorAll('.dsc-notepad-text')];
    const area = areas[areas.length - 1];
    area.focus();
    area.setSelectionRange(0, 0);
  });
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(200);
  console.log('UP_FROM_START', JSON.stringify(await state()));
} finally { await browser.close(); }
