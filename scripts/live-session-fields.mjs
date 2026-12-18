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
    const index = window.__sessionCards.sessionIndex();
    const rows = Object.values(index);
    const keys = [...new Set(rows.flatMap((row) => Object.keys(row ?? {})))].sort();
    const sample = rows.slice(0, 2).map((row) => JSON.parse(JSON.stringify(row)));
    const origins = [...new Set(rows.map((row) => `${row?.origin ?? 'none'}|parent=${row?.parentId ? 'yes' : 'no'}`))].sort();
    const scheduled = rows.filter((row) => /schedule|定时|·/.test(`${row?.title ?? row?.displayTitle ?? ''}`)).slice(0, 8).map((row) => ({ id: (row.id ?? '').slice(0, 22), title: row.title, displayTitle: row.displayTitle, origin: row.origin, parentId: row.parentId, keys: Object.keys(row).sort() }));
    return { count: rows.length, origins, scheduled };
  }), null, 1));
} finally { await browser.close(); }
