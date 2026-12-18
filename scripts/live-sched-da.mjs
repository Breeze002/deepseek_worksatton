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
    const out = [];
    for (const id of ['session-0b0134ba-7919-49e9-9827-d9ea96040f4a', 'session-2d3a5594-0176-4b9e-92c2-c5f1e33d1ddb']) {
      const row = index[id];
      if (row === undefined) { out.push({ id: id.slice(0, 22), missing: true }); continue; }
      const outline = row.projectionValues?.turnOutline ?? [];
      out.push({ id: id.slice(0, 22), title: row.displayTitle ?? row.title, turns: outline.length, prompts: outline.slice(-4).map((t) => String(t.prompt ?? '').slice(0, 120)), sample: outline[0] ? Object.keys(outline[0]) : [] });
    }
    return out;
  }), null, 2));
} finally { await browser.close(); }
