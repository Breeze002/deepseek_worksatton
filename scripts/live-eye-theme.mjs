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
  console.log(JSON.stringify(await page.evaluate(() => {
    const read = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
    const body = getComputedStyle(document.body);
    const root = getComputedStyle(document.documentElement);
    return {
      scheme: document.documentElement.dataset.dsThemeSource ?? document.documentElement.getAttribute('data-theme') ?? null,
      bodyBg: body.backgroundColor,
      text: body.color,
      tokens: {
        bgBase: read('--dsw-alias-bg-base'),
        bgLayer1: read('--dsw-alias-bg-layer-1'),
        labelPrimary: read('--dsw-alias-label-primary'),
        sidebar: read('--dsw-specific-sidebar-fill'),
        accent: read('--dsw-alias-state-business-primary'),
        border2: read('--dsw-alias-border-l2'),
      },
      rootBg: root.backgroundColor,
    };
  }), null, 1));
} finally { await browser.close(); }
