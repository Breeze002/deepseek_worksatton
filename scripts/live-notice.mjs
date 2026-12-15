import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const logs = [];
page.on('console', (message) => { if (String(message.text()).includes('sessionCards')) logs.push(message.text().slice(0, 160)); });
page.on('pageerror', (error) => logs.push('ERR ' + String(error).slice(0, 160)));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const state = await page.evaluate(() => ({
    loaded: window.__sessionCards !== undefined,
    stack: document.querySelectorAll('.dsc-notice-stack').length,
    notices: document.querySelectorAll('.dsc-notice').length,
  }));
  console.log('STATE', JSON.stringify(state));
  console.log('LOGS', JSON.stringify(logs.slice(0, 4)));
} finally { await browser.close(); }
