import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const active = () => page.evaluate(() => {
  const a = document.activeElement;
  return { tag: a?.tagName ?? null, cls: String(a?.className ?? '').slice(0, 30), composer: a?.hasAttribute?.('data-composer-input') === true, caret: a?.tagName === 'TEXTAREA' ? a.selectionStart : null };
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
  // simulate the shell grabbing focus back to the composer right after the notepad opens
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyO', key: 'o', altKey: true, bubbles: true, cancelable: true }));
    setTimeout(() => document.querySelector('[data-composer-input]')?.focus(), 60);
  });
  await page.waitForTimeout(1200);
  console.log('AFTER_STEAL', JSON.stringify(await active()));
  // a repeated Alt+O (key repeat) must not toggle the notepad shut
  const openBefore = await page.evaluate(() => document.querySelector('.dsc-notepad') !== null);
  await page.evaluate(() => {
    for (let i = 0; i < 3; i += 1) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyO', key: 'o', altKey: true, repeat: true, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(700);
  const openAfter = await page.evaluate(() => document.querySelector('.dsc-notepad') !== null);
  console.log('REPEAT', openBefore, openAfter, JSON.stringify(await active()));
} finally { await browser.close(); }
