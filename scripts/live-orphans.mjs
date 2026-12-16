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
    const groups = window.__sessionCards.groups();
    const members = new Set();
    for (const g of groups) for (const m of g.members ?? []) members.add(m.sessionId);
    const index = window.__sessionCards.sessionIndex();
    const orphans = Object.entries(index).filter(([id]) => !members.has(id)).map(([id, s]) => ({ id: id.slice(0, 22), title: s?.title ?? '', cwd: s?.cwd ?? '', created: s?.createdAt ?? null, running: s?.running ?? false }));
    return { groupCounts: groups.map((g) => `${g.name}:${(g.members ?? []).length}`), orphanCount: orphans.length, orphans: orphans.slice(-3).map((o) => o.id) };
  }), null, 1));
} finally { await browser.close(); }
