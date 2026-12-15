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
  await page.waitForTimeout(9000);
  const rows = await page.evaluate(() => {
    const index = window.__sessionCards.sessionIndex();
    const groups = window.__sessionCards.groups();
    const out = [];
    for (const group of groups) {
      for (const member of group.members ?? []) {
        const s = index[member.sessionId];
        out.push({ alias: member.alias, running: s?.running ?? null, completed: s?.completed ?? null, pending: s?.pendingInteraction ?? null, count: s?.runningSubagentCount ?? null });
      }
    }
    return out;
  });
  console.log(JSON.stringify(rows.slice(0, 14)));
} finally { await browser.close(); }
