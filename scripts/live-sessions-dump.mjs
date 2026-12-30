import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  const data = await page.evaluate(() => {
    const index = window.__sessionCards.sessionIndex();
    const rows = Object.values(index).map((s) => ({
      id: s.id ?? s.sessionId ?? null,
      title: s.title ?? null,
      running: s.running === true,
      updatedAt: s.updatedAt ?? null,
      archived: s.archived ?? null,
      origin: s.origin ?? null,
      parent: s.parentId ?? s.parentSession ?? null,
      keys: Object.keys(s).slice(0, 25),
    }));
    return { count: rows.length, sample: rows[0], rows: rows.map(({ keys, ...rest }) => rest), allKeys: Object.keys(Object.values(index)[0] ?? {}) };
  });
  console.log(JSON.stringify(data));
} finally { await browser.close(); }
