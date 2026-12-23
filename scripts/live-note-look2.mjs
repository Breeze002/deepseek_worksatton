import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const sid = await page.evaluate(() => window.__sessionCards.groups()[0].members[0].sessionId);
  await page.evaluate((id) => window.__sessionCards.openSession(id), sid);
  await page.waitForTimeout(2500);
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2000);
  console.log(JSON.stringify(await page.evaluate(() => {
    const area = document.querySelector('.dsc-note-text');
    const note = document.querySelector('.dsc-note');
    const styles = [...document.querySelectorAll('style')].filter((s) => (s.textContent ?? '').includes('.dsc-note-text'));
    const chain = [];
    let node = area;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      chain.push({ tag: node.tagName, cls: String(node.getAttribute('class') ?? '').slice(0, 40), color: cs.color, font: cs.fontSize, zoom: cs.zoom, transform: cs.transform });
      node = node.parentElement;
    }
    const rules = [];
    for (const sheet of [...document.styleSheets]) {
      try {
        for (const rule of [...sheet.cssRules]) {
          if (rule.selectorText && rule.selectorText.includes('.dsc-note')) rules.push(`${rule.selectorText} { ${rule.style.color ? `color:${rule.style.color};` : ''}${rule.style.fontSize ? `font-size:${rule.style.fontSize};` : ''} }`);
        }
      } catch {}
    }
    return { styleTags: styles.length, chain: chain.slice(0, 5), rules: rules.slice(0, 8), areaDisplay: getComputedStyle(area).display };
  }), null, 1));
} finally { await browser.close(); }
