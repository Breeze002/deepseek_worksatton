import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const composerInfo = () => page.evaluate(() => {
  const active = document.activeElement;
  const composer = document.querySelector('[data-composer-input]');
  const selection = window.getSelection();
  const text = composer?.textContent ?? composer?.value ?? '';
  let caret = null;
  let afterText = null;
  let startTag = null;
  if (active?.tagName === 'TEXTAREA' || active?.tagName === 'INPUT') caret = active.selectionStart;
  else if (selection !== null && selection.rangeCount > 0 && active?.hasAttribute?.('data-composer-input') && composer !== null) {
    const range = selection.getRangeAt(0);
    caret = range.startOffset;
    startTag = range.startContainer?.nodeName ?? null;
    const tail = document.createRange();
    tail.selectNodeContents(composer);
    tail.setStart(range.startContainer, range.startOffset);
    afterText = tail.toString();
  }
  return {
    activeTag: active?.tagName ?? null,
    isComposer: active?.hasAttribute?.('data-composer-input') === true,
    draft: text,
    caret,
    startTag,
    afterText,
    draftLength: text.length,
  };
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
    await page.waitForTimeout(700);
  }
  // write a draft in the composer, then open and close the notepad
  await page.click('[data-composer-input]');
  await page.keyboard.type('草稿末尾');
  await page.waitForTimeout(300);
  console.log('DRAFT', JSON.stringify(await composerInfo()));
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2000);
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(1000);
  console.log('BACK', JSON.stringify(await composerInfo()));
  // clean the draft
  await page.keyboard.press('Control+KeyA');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(300);
  console.log('CLEANED', JSON.stringify(await composerInfo()));
} finally { await browser.close(); }
