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
  await page.evaluate(() => {
    const areas = [...document.querySelectorAll('.dsc-notepad-text')];
    const area = areas[areas.length - 1];
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    const lines = Array.from({ length: 80 }, (_, i) => `第 ${i + 1} 行记事内容`).join('\n');
    setValue.call(area, lines);
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(700);
  const info = () => page.evaluate(() => {
    const body = document.querySelector('.dsc-notepad-body');
    const note = document.querySelector('.dsc-notepad');
    const cs = body === null ? null : getComputedStyle(body);
    if (body === null) return null;
    const box = body.getBoundingClientRect();
    return {
      body: { top: Math.round(body.scrollTop), h: Math.round(body.scrollHeight), client: Math.round(body.clientHeight), overflow: cs.overflowY },
      note: { h: Math.round(note.scrollHeight), client: Math.round(note.clientHeight) },
      areas: [...document.querySelectorAll('.dsc-notepad-text')].map((a) => ({ valueLen: a.value.length, top: Math.round(a.scrollTop), h: Math.round(a.scrollHeight), client: Math.round(a.clientHeight), styleH: a.style.height })),
      box: { x: box.x, y: box.y, w: box.width, h: box.height },
    };
  });
  console.log('BEFORE', JSON.stringify(await info()));
  const st = await info();
  await page.mouse.move(st.box.x + st.box.w / 2, st.box.y + Math.min(200, st.box.h / 2));
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(500);
  console.log('AFTER', JSON.stringify(await info()));
} finally { await browser.close(); }
