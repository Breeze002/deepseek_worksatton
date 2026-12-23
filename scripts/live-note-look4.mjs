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
    const out = [];
    let index = 0;
    for (const sheet of [...document.styleSheets]) {
      const owner = sheet.ownerNode;
      index += 1;
      try {
        const rules = [...sheet.cssRules];
        const hit = rules.some((rule) => (rule.selectorText ?? '').includes('.dsc-note'));
        if (!hit) continue;
        out.push({
          index,
          plugin: owner?.getAttribute?.('data-plugin') ?? null,
          pluginCss: owner?.getAttribute?.('data-plugin-css') ?? null,
          text: (owner?.textContent ?? '').slice(0, 140),
          noteRules: rules.filter((rule) => (rule.selectorText ?? '').includes('.dsc-note')).map((rule) => rule.cssText.slice(0, 200)),
        });
      } catch {}
    }
    return out;
  }), null, 1));
} finally { await browser.close(); }
