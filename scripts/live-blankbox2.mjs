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
  const rowBox = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')];
    const row = rows.find((r) => r.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]') !== null);
    if (row === undefined) return null;
    row.setAttribute('data-probe-row', '1');
    const b = row.getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height, text: row.textContent.slice(0, 30) };
  });
  console.log('ROW', JSON.stringify(rowBox));
  if (rowBox !== null) {
    await page.mouse.move(rowBox.x + rowBox.w / 2, rowBox.y + rowBox.h / 2);
    await page.waitForTimeout(500);
  }
  console.log(JSON.stringify(await page.evaluate(() => {
    const row = document.querySelector('[data-probe-row]');
    if (row === null) return null;
    const actions = row.querySelector('.dsc-row-actions');
    const button = row.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]');
    const ar = actions?.getBoundingClientRect();
    const br = button?.getBoundingClientRect();
    const as = actions === null ? null : getComputedStyle(actions);
    const bs = button === null ? null : getComputedStyle(button);
    return {
      hover: row.matches(':hover'),
      actions: actions === null ? null : { w: Math.round(ar.width), h: Math.round(ar.height), display: as.display, opacity: as.opacity, overflow: as.overflow, parentW: Math.round(actions.parentElement.getBoundingClientRect().width) },
      button: button === null ? null : { w: Math.round(br.width), h: Math.round(br.height), x: Math.round(br.x), y: Math.round(br.y), display: bs.display, vis: bs.visibility, opacity: bs.opacity },
      rowW: Math.round(row.getBoundingClientRect().width),
    };
  }), null, 1));
} finally { await browser.close(); }
