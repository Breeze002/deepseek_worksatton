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
    const keys = [...new Set(rows.flatMap((row) => Object.keys(row.projectionValues ?? {})))].sort();
    const row = index['session-2d3a5594-0176-4b9e-92c2-c5f1e33d1ddb'];
    const sample = row === undefined ? null : { keys: Object.keys(row.projectionValues ?? {}), inbox: row.projectionValues?.inbox ?? null, metadata: row.projectionValues?.sessionListMetadata ?? null };
    const active = rows.filter((r) => r.running === true).slice(0, 5).map((r) => ({ id: r.id.slice(0, 22), title: r.displayTitle ?? r.title, inbox: r.projectionValues?.inbox ?? null }));
    return { keys, inbox: sample?.inbox ?? null, metadata: sample?.metadata ?? null, active };
  }), null, 2));
} finally { await browser.close(); }
