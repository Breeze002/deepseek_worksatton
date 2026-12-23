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
  const sid = await page.evaluate(() => {
    const groups = window.__sessionCards.groups();
    for (const g of groups) for (const m of g.members ?? []) if (/ 空白$/.test(m.alias)) return m.sessionId;
    return groups[0].members[0].sessionId;
  });
  await page.evaluate((id) => window.__sessionCards.openSession(id), sid);
  await page.waitForTimeout(2500);
  if (await page.evaluate(() => document.querySelector('.dsc-notepad') !== null)) {
    await page.keyboard.press('Alt+KeyO');
    await page.waitForTimeout(800);
  }
  await page.evaluate(() => {
    window.__focusTrace = [];
    const describe = () => {
      const a = document.activeElement;
      return `${a?.tagName ?? 'none'}.${String(a?.className ?? '').slice(0, 30)}${a?.hasAttribute?.('data-composer-input') ? '[composer]' : ''}`;
    };
    window.__focusTrace.push({ t: 0, a: describe() });
    document.addEventListener('focusin', (event) => {
      window.__focusTrace.push({ t: Math.round(performance.now()), a: `${event.target?.tagName}.${String(event.target?.className ?? '').slice(0, 30)}${event.target?.hasAttribute?.('data-composer-input') ? '[composer]' : ''}` });
    });
    document.addEventListener('focusout', (event) => {
      window.__focusTrace.push({ t: Math.round(performance.now()), out: `${event.target?.tagName}.${String(event.target?.className ?? '').slice(0, 30)}` });
    });
  });
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2500);
  console.log(JSON.stringify(await page.evaluate(() => ({
    trace: window.__focusTrace.slice(0, 20),
    active: (() => { const a = document.activeElement; return `${a?.tagName}.${String(a?.className ?? '').slice(0, 30)}`; })(),
    note: document.querySelector('.dsc-notepad') !== null,
  })), null, 1));
} finally { await browser.close(); }
