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
    const sched = [];
    for (const row of rows) {
      const outline = row?.projectionValues?.turnOutline ?? [];
      const prompts = outline.map((t) => typeof t?.prompt === 'string' ? t.prompt.slice(0, 60) : '');
      if (prompts.some((p) => /SCHEDULE|scheduled message/.test(p))) sched.push({ id: row.id.slice(0, 22), title: row.displayTitle ?? row.title, n: outline.length, last: prompts.slice(-2) });
    }
    const groups = window.__sessionCards.groups();
    const members = new Set();
    for (const g of groups) for (const m of g.members ?? []) members.add(m.sessionId);
    const schedMembers = sched.filter((s) => [...members].some((id) => id.startsWith(s.id)));
    return { total: rows.length, schedCount: sched.length, sched: sched.slice(0, 6), schedMembers };
  }), null, 2));
} finally { await browser.close(); }
