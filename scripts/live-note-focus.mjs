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
  // make sure the notepad starts closed for this session
  if (await page.evaluate(() => document.querySelector('.dsc-notepad') !== null)) {
    await page.keyboard.press('Alt+KeyO');
    await page.waitForTimeout(800);
  }
  // focus the composer first, then Alt+O
  await page.evaluate(() => document.querySelector('[data-composer-input]')?.focus());
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2500);
  const opened = await page.evaluate(() => {
    const active = document.activeElement;
    return {
      note: document.querySelector('.dsc-notepad') !== null,
      active: active?.className ?? active?.tagName ?? null,
      isTextarea: active?.tagName === 'TEXTAREA',
      caretAtEnd: active?.tagName === 'TEXTAREA' && active.selectionStart === active.value.length,
    };
  });
  console.log('OPENED', JSON.stringify(opened));
  // type, then Ctrl+S at once: it must save immediately (not wait for the debounce, no browser dialog)
  await page.keyboard.type('快捷键测试');
  await page.keyboard.press('Control+KeyS');
  await page.waitForTimeout(500);
  console.log('CTRL_S', JSON.stringify(await page.evaluate(() => ({
    status: document.querySelector('.dsc-notepad-status')?.textContent ?? '',
    error: document.querySelector('.dsc-notepad-error')?.textContent ?? '',
    text: [...document.querySelectorAll('.dsc-notepad-text')].map((n) => n.value),
  }))));
  // Alt+O closes and returns focus to the conversation composer
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(1200);
  console.log('CLOSED', JSON.stringify(await page.evaluate(() => {
    const active = document.activeElement;
    return {
      note: document.querySelector('.dsc-notepad') !== null,
      active: active?.tagName ?? null,
      isComposer: active?.hasAttribute?.('data-composer-input') === true,
    };
  })));
} finally { await browser.close(); }
