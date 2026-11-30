import { chromium } from 'playwright';
const url = process.argv[2];
const ids = (process.argv[3] ?? '').split(',').filter((v) => v.length > 0);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage();
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (typeof AbortSignal.any !== 'function') AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(7000);
  const out = await page.evaluate((list) => {
    const byId = window.__sessionCards.sessionIndex();
    const present = list.filter((id) => byId[id] !== undefined);
    return { total: Object.keys(byId).length, checked: list.length, stillListed: present.length, sample: present.slice(0, 5) };
  }, ids);
  console.log('STALE', JSON.stringify(out));
} finally { await browser.close(); }
