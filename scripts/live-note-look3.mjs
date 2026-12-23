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
    const hits = [];
    const walk = (rules, source) => {
      for (const rule of rules) {
        try {
          if (rule.cssRules !== undefined) { walk(rule.cssRules, source); continue; }
          if (rule.selectorText === undefined) continue;
          if (!rule.selectorText.includes('dsc-note') && !rule.selectorText.includes('textarea') && !rule.selectorText.includes('*')) continue;
          let matches = false;
          try { matches = area.matches(rule.selectorText) || note.matches(rule.selectorText); } catch { matches = false; }
          if (!matches) continue;
          const color = rule.style.getPropertyValue('color');
          const size = rule.style.getPropertyValue('font-size');
          if (color === '' && size === '') continue;
          hits.push({ selector: rule.selectorText.slice(0, 120), color, colorPrio: rule.style.getPropertyPriority('color'), size, sizePrio: rule.style.getPropertyPriority('font-size'), source });
        } catch {}
      }
    };
    let index = 0;
    for (const sheet of [...document.styleSheets]) {
      const owner = sheet.ownerNode?.getAttribute?.('data-plugin-css') ?? sheet.ownerNode?.getAttribute?.('data-plugin') ?? `sheet-${index}`;
      index += 1;
      try { walk(sheet.cssRules, owner); } catch {}
    }
    return { noteStyle: note.getAttribute('style'), noteCount: document.querySelectorAll('.dsc-note').length, areaCount: document.querySelectorAll('.dsc-note-text').length, hits: hits.slice(0, 20), rootPrimary: getComputedStyle(document.body).getPropertyValue('--dsw-alias-label-primary'), rootCaption: getComputedStyle(document.body).getPropertyValue('--dsw-alias-label-caption') };
  }), null, 1));
} finally { await browser.close(); }
