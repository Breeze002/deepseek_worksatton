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
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row[data-drag-row]')];
    const list = rows[0]?.closest('[data-drag-list]');
    return { rows: rows.slice(0, 2).map((r) => { const b = r.getBoundingClientRect(); return { x: b.x + 30, y: b.y + b.height / 2, drag: r.getAttribute('data-drag-row') }; }), listAttr: list === null ? 'none' : list.getAttribute('data-drag-list'), listCls: list === null ? 'none' : list.className };
  });
  console.log('INFO', JSON.stringify(info));
  await page.evaluate(() => {
    window.__pdLog = [];
    document.addEventListener('pointerdown', (event) => {
      let chain = []; let node = event.target; for (let i = 0; i < 5 && node; i += 1) { chain.push(node.tagName + '.' + String(node.getAttribute?.('class') ?? '').slice(0, 30)); node = node.parentElement; }
      window.__pdLog.push({ chain, actions: event.target?.closest?.('.dsc-row-actions') !== null, drag: event.target?.closest?.('[data-drag-row]')?.getAttribute?.('data-drag-row') ?? null, list: event.target?.closest?.('[data-drag-list]') !== null, button: event.button });
    }, true);
    const list = document.querySelector('.dsc-member-panel [data-drag-list]');
    window.__listLog = [];
    list?.addEventListener('pointerdown', () => window.__listLog.push('bubble'), false);
    list?.addEventListener('pointerdown', () => window.__listLog.push('capture'), true);
  });
  await page.mouse.move(info.rows[0].x, info.rows[0].y);
  await page.mouse.down();
  await page.waitForTimeout(500);
  console.log('HOLD', JSON.stringify(await page.evaluate(() => ({ dragging: document.querySelectorAll('.dsc-row.is-dragging').length, log: window.__pdLog, listLog: window.__listLog, drag: window.__dscDrag ?? null }))));
  await page.mouse.move(info.rows[1].x, info.rows[1].y, { steps: 6 });
  await page.waitForTimeout(300);
  console.log('OVER', JSON.stringify(await page.evaluate(() => ({ over: document.querySelectorAll('.dsc-row.is-drop-target').length }))));
  await page.mouse.up();
  await page.waitForTimeout(1000);
  console.log('AFTER', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.dsc-member-panel .dsc-row[data-drag-row]')].slice(0, 2).map((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').trim()))));
} finally { await browser.close(); }
