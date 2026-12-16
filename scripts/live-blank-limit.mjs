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
  await page.waitForTimeout(7000);
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e).slice(0, 200)}`));
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2200);
  const info = () => page.evaluate(() => {
    const groups = window.__sessionCards.groups();
    const g = groups.find((x) => x.name === 'test') ?? groups[0];
    return { members: (g.members ?? []).length, alias: (g.members ?? []).map((m) => m.alias) };
  });
  console.log('START', JSON.stringify(await info()));
  for (let i = 0; i < 2; i += 1) {
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.dsc-member-panel .dsc-row')];
      const row = rows.find((r) => r.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]') !== null);
      row?.querySelector('button[title="Bundle a blank conversation"], button[title="捆绑一个空白对话"]')?.click();
    });
    await page.waitForTimeout(3500);
    console.log(`AFTER${i + 1}`, JSON.stringify(await info()));
  }
  console.log('ERRORS', JSON.stringify(errors.slice(-4)));
} finally { await browser.close(); }
