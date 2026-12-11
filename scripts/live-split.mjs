import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const logs = [];
page.on('pageerror', (error) => logs.push('ERR ' + String(error).slice(0, 200)));
page.on('console', (message) => { const text = message.text(); if (message.type() === 'error' || text.includes('sessionCards')) logs.push('CONSOLE ' + text.slice(0, 240)); });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
const info = () => page.evaluate(() => {
  const split = document.querySelector('.dsc-split');
  const panes = [...document.querySelectorAll('.dsc-split-pane')];
  return {
    split: split !== null,
    panes: panes.length,
    active: panes.findIndex((pane) => pane.classList.contains('is-active')),
    filled: panes.map((pane) => pane.innerText.trim().length),
    composers: panes.map((pane) => pane.querySelector('[data-composer-input]') !== null),
    board: document.querySelector('.dsc-root') !== null,
    bodyHasSplit: (document.body.innerText ?? '').includes('dsc-split'),
    sample: (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 120),
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    rows[0]?.querySelector('button[title="捆绑两个人"], button[title="Bundle two members"]')?.click();
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].filter((row) => !row.textContent.includes('Group chat'));
    rows[1]?.querySelector('button[title="捆绑两个人"], button[title="Bundle two members"]')?.click();
  });
  await page.waitForTimeout(800);
  const opened = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.dsc-member-panel .dsc-row')].find((r) => (r.querySelector('.dsc-row-alias')?.textContent ?? '').includes(' + '));
    const button = row?.querySelector('button[title="双栏打开"], button[title="Open side by side"]');
    button?.click();
    return button !== undefined;
  });
  await page.waitForTimeout(6000);
  console.log('OPENED', opened);
  console.log('SPLIT', JSON.stringify(await info()));
  await press('ArrowRight', 'ArrowRight', { altKey: true });
  await page.waitForTimeout(600);
  console.log('AFTER_RIGHT', JSON.stringify(await info()));
  await press('ArrowLeft', 'ArrowLeft', { altKey: true });
  await page.waitForTimeout(600);
  console.log('AFTER_LEFT', JSON.stringify(await info()));
  console.log('LOGS', JSON.stringify(logs.filter((line) => line.includes('sessionCards')).slice(0, 8)));
} finally { await browser.close(); }
