import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const key = (code, k, extra = {}) => page.evaluate(({ c, keyName, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: keyName, bubbles: true, ...e }));
}, { c: code, keyName: k, e: extra });
const rows = () => page.evaluate(() => ({ current: window.__sessionCards.currentSessionId().slice(0, 22), rows: [...document.querySelectorAll('.dsc-member-panel .dsc-row')].map((r) => ({ alias: (r.querySelector('.dsc-row-alias')?.textContent ?? '').trim(), active: r.classList.contains('is-active') || r.querySelector('.dsc-row-main.is-active') !== null })) }));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  const before = await rows();
  // choose a member row that is not the current one and has the blank-bundle button
  const target = await page.evaluate(() => {
    const current = window.__sessionCards.currentSessionId();
    const currentAlias = (() => {
      const groups = window.__sessionCards.groups();
      for (const g of groups) for (const m of g.members ?? []) if (m.sessionId === current) return m.alias;
      return null;
    })();
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((r) => {
      const alias = (r.querySelector('.dsc-row-alias')?.textContent ?? '').trim();
      return currentAlias !== null && !alias.includes(currentAlias) && r.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]') !== null;
    });
    if (row === undefined) return null;
    const b = row.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, alias: row.querySelector('.dsc-row-alias')?.textContent ?? '' };
  });
  console.log('TARGET', JSON.stringify(target), 'CURRENT', JSON.stringify(before.current));
  if (target === null) process.exit(0);
  await page.mouse.move(target.x, target.y);
  await page.waitForTimeout(400);
  const rowOfTarget = await page.evaluate((alias) => {
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').trim() === alias);
    row?.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]')?.click();
    return row !== undefined;
  }, target.alias);
  await page.waitForTimeout(4000);
  const after = await rows();
  console.log('CLICKED', rowOfTarget, 'AFTER', JSON.stringify(after.rows.find((r) => r.alias.includes(target.alias))));
  // Now cycle from the current member: should not reach this other bundle.
  await key('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(1200);
  console.log('AFTER_RIGHT', JSON.stringify(await rows()));
  console.log('WARNINGS', JSON.stringify(errors.slice(-5)));
  // Open the target's row and cycle to its blank
  await page.evaluate((alias) => {
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').trim() === alias);
    row?.querySelector('.dsc-row-main')?.click();
  }, target.alias);
  await page.waitForTimeout(2500);
  const afterOpen = await rows();
  await key('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(2500);
  console.log('OPENED', JSON.stringify(afterOpen.current), 'RIGHT', JSON.stringify(await rows()));
} finally { await browser.close(); }
