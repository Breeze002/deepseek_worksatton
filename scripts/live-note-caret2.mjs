import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const info = () => page.evaluate(() => {
  const active = document.activeElement;
  const areas = [...document.querySelectorAll('.dsc-notepad-text')];
  return {
    note: document.querySelector('.dsc-notepad') !== null,
    active: active?.className ?? active?.tagName ?? null,
    value: active?.tagName === 'TEXTAREA' ? active.value : null,
    caret: active?.tagName === 'TEXTAREA' ? active.selectionStart : null,
    lastIndex: areas.indexOf(active),
    count: areas.length,
  };
});
const openSession = async (id) => { await page.evaluate((sid) => window.__sessionCards.openSession(sid), id); await page.waitForTimeout(2500); };
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const sessions = await page.evaluate(() => {
    const out = [];
    for (const g of window.__sessionCards.groups()) for (const m of g.members ?? []) out.push({ id: m.sessionId, alias: m.alias });
    return out;
  });
  const a = sessions[0].id;
  const b = sessions.find((s) => s.id !== a).id;
  await openSession(a);
  if (await page.evaluate(() => document.querySelector('.dsc-notepad') !== null)) {
    await page.keyboard.press('Alt+KeyO');
    await page.waitForTimeout(700);
  }
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(1800);
  console.log('A_OPEN', JSON.stringify(await info()));
  // type at the caret, save, close, switch away, come back
  await page.keyboard.type('尾巴');
  await page.keyboard.press('Control+KeyS');
  await page.waitForTimeout(400);
  console.log('A_TYPED', JSON.stringify(await info()));
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(700);
  await openSession(b);
  await openSession(a);
  console.log('A_BACK', JSON.stringify(await info()));
  // click the notepad's tab header if present? just press Alt+O twice (close if open, reopen)
  if (await page.evaluate(() => document.querySelector('.dsc-notepad') !== null)) {
    await page.keyboard.press('Alt+KeyO');
    await page.waitForTimeout(700);
  }
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(1800);
  console.log('A_REOPEN', JSON.stringify(await info()));
} finally { await browser.close(); }
