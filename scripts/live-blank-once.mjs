import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const errors = [];
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 200)}`));
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  const before = await page.evaluate(() => ({
    board: document.querySelector('.dsc-root') !== null,
    rows: [...document.querySelectorAll('.dsc-member-panel .dsc-row')].map((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').trim()),
  }));
  console.log('BEFORE board', before.board, JSON.stringify(before.rows.slice(0, 4)));
  const picked = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')];
    const row = rows.find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').includes('+') === false && r.querySelector('button[title="捆绑一个空白对话"], button[title="Bundle a blank conversation"]') !== null);
    if (row === undefined) return null;
    const b = row.getBoundingClientRect();
    row.setAttribute('data-probe-row', '1');
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, alias: (row.querySelector('.dsc-row-alias')?.textContent ?? '').trim() };
  });
  if (picked === null) { console.log('NO_ROW'); process.exit(0); }
  await page.mouse.move(picked.x, picked.y);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const row = document.querySelector('[data-probe-row]');
    row?.querySelector('button[title="捆绑一个空白对话"], button[title="Bundle a blank conversation"]')?.click();
  });
  let changed = false;
  let afterRows = [];
  for (let i = 0; i < 20; i += 1) {
    await page.waitForTimeout(500);
    afterRows = await page.evaluate(() => [...document.querySelectorAll('.dsc-member-panel .dsc-row')].map((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').trim()));
    if (afterRows.some((alias) => alias.includes(picked.alias) && alias.includes('空白'))) { changed = true; break; }
  }
  console.log('PICKED', picked.alias);
  console.log('AFTER', JSON.stringify(afterRows.filter((a) => a.includes('空白')).slice(0, 4)));
  console.log('VERDICT', changed ? 'one click bundled the blank ✓' : 'not bundled after one click ✗');
  console.log('ERRORS', JSON.stringify(errors.filter((e) => /abort|bundle/i.test(e)).slice(-4)));
} finally { await browser.close(); }
