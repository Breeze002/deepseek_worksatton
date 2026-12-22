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
    return rows.slice(0, 3).map((row) => {
      const b = row.getBoundingClientRect();
      return { alias: (row.querySelector('.dsc-row-alias')?.textContent ?? '').trim(), x: b.x + 30, y: b.y + b.height / 2, drag: row.getAttribute('data-drag-row'), buttons: ['moveUp', 'moveDown'].some((t) => row.querySelector(`button[title="${t}"], button[title="${t === 'moveUp' ? '上移' : '下移'}"]`) !== null) };
    });
  });
  if (info.length < 2) { console.log('NOT_ENOUGH_ROWS', JSON.stringify(info)); process.exit(0); }
  console.log('ROWS', JSON.stringify(info.map((r) => r.alias)));
  console.log('MOVE_BUTTONS', JSON.stringify(info.map((r) => r.buttons)));
  await page.mouse.move(info[0].x, info[0].y);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await page.mouse.move(info[1].x, info[1].y, { steps: 6 });
  await page.waitForTimeout(250);
  await page.mouse.up();
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => [...document.querySelectorAll('.dsc-member-panel .dsc-row[data-drag-row]')].slice(0, 3).map((row) => (row.querySelector('.dsc-row-alias')?.textContent ?? '').trim()));
  console.log('AFTER', JSON.stringify(after));
  console.log('VERDICT', JSON.stringify(after) !== JSON.stringify(info.map((r) => r.alias)) ? 'long-press drag reordered the rows ✓' : 'rows unchanged ✗');
} finally { await browser.close(); }
