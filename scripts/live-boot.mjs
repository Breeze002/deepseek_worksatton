import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text().slice(0, 300)}`);
});
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (typeof AbortSignal.any !== 'function') AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(9000);
  const state = await page.evaluate(() => ({
    handle: typeof window.__sessionCards !== 'undefined',
    sidebarEntry: document.querySelector('[class*=panellist] [data-dsc], .dsc-entry, [class*=panellist] button') !== null,
    region: document.querySelector('[class*=regionArea]') !== null,
    markers: [...document.querySelectorAll('*')].filter((n) => (n.textContent ?? '').startsWith?.('sessionCards')).length,
    bodyText: (document.body.innerText ?? '').slice(0, 160),
  }));
  console.log('STATE', JSON.stringify(state));
  console.log('ERRORS', JSON.stringify(errors.slice(0, 6), null, 1));
} finally {
  await browser.close();
}
