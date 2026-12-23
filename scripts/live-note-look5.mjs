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
    const sheets = [...document.styleSheets];
    sheets.forEach((sheet, index) => {
      const owner = sheet.ownerNode;
      const walk = (rules, path) => {
        for (const rule of rules) {
          try {
            if (rule.cssRules !== undefined) { walk(rule.cssRules, `${path} > ${rule.conditionText ?? rule.name ?? 'group'}`); continue; }
            if ((rule.selectorText ?? '').includes('.dsc-note') && (rule.style.color !== '' || rule.style.fontSize !== '')) {
              out.push({ index, path, selector: rule.selectorText.slice(0, 80), color: rule.style.color, size: rule.style.fontSize, ownerTag: owner?.tagName ?? null, plugin: owner?.getAttribute?.('data-plugin') ?? null, pluginCss: owner?.getAttribute?.('data-plugin-css') ?? null, href: sheet.href ?? null, text: (owner?.textContent ?? '').slice(0, 80) });
            }
          } catch {}
        }
      };
      try { walk(sheet.cssRules, ''); } catch {}
    });
    return out;
  }), null, 1));
} finally { await browser.close(); }
