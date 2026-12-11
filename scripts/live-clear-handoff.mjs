import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const logs = [];
page.on('console', (message) => { if (String(message.text()).includes('sessionCards')) logs.push(message.text().slice(0, 200)); });
page.on('pageerror', (error) => logs.push('ERR ' + String(error).slice(0, 200)));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? '') === 'New session in huifeng.yan');
    button?.click();
  });
  await page.waitForTimeout(3000);
  await page.click('[data-composer-input]');
  await page.keyboard.type('/clear', { delay: 60 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(6000);
  const after = await page.evaluate(() => ({
    current: (window.__sessionCards?.currentSessionId?.() ?? '').slice(0, 20),
    editable: document.querySelector('[data-composer-input]')?.getAttribute('contenteditable') === 'true',
  }));
  console.log('AFTER', JSON.stringify(after));
  console.log('CONSOLE', JSON.stringify(logs.slice(0, 4)));
} finally { await browser.close(); }
