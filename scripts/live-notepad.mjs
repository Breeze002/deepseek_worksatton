import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const open = async (id) => { await page.evaluate((sid) => window.__sessionCards.openSession(sid), id); await page.waitForTimeout(2500); };
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const sid = await page.evaluate(() => {
    const groups = window.__sessionCards.groups();
    for (const g of groups) for (const m of g.members ?? []) if (/ 空白$/.test(m.alias)) return m.sessionId;
    for (const g of groups) for (const m of g.members ?? []) return m.sessionId;
    return null;
  });
  console.log('SESSION', sid);
  await open(sid);
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2000);
  const opened = await page.evaluate(() => ({
    note: document.querySelector('.dsc-notepad') !== null,
    title: document.querySelector('.dsc-notepad-head-title')?.textContent ?? null,
    areas: document.querySelectorAll('.dsc-notepad-text').length,
  }));
  console.log('OPEN', JSON.stringify(opened));
  // type text and wait for the debounced save
  await page.click('.dsc-notepad-text');
  await page.keyboard.type('第一行笔记 hello');
  await page.waitForTimeout(1200);
  console.log('SAVED', await page.evaluate(() => document.querySelector('.dsc-notepad-status')?.textContent ?? ''));
  // put text with caret in the middle, paste an image there
  await page.evaluate(() => {
    const area = document.querySelector('.dsc-notepad-text');
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setValue.call(area, '前半后半');
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(300);
  const pasted = await page.evaluate(async () => {
    const area = document.querySelector('.dsc-notepad-text');
    area.focus();
    area.setSelectionRange(2, 2);
    const canvas = document.createElement('canvas');
    canvas.width = 40; canvas.height = 30;
    const context = canvas.getContext('2d');
    context.fillStyle = '#40a060'; context.fillRect(0, 0, 40, 30);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], 'probe.png', { type: 'image/png' });
    const data = new DataTransfer();
    data.items.add(file);
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: data });
    area.dispatchEvent(event);
    return true;
  });
  await page.waitForTimeout(2500);
  const mixed = await page.evaluate(() => ({
    areas: [...document.querySelectorAll('.dsc-notepad-text')].map((node) => node.value),
    images: document.querySelectorAll('.dsc-notepad-image img').length,
    src: (document.querySelector('.dsc-notepad-image img')?.getAttribute('src') ?? '').slice(0, 22),
  }));
  console.log('PASTED', pasted, JSON.stringify(mixed));
  await page.waitForTimeout(800);
  // reload and check it persisted with the same Session
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await open(sid);
  // The right-sidebar layout is remembered by the shell, so the tab may already be open.
  const restoredBefore = await page.evaluate(() => document.querySelector('.dsc-notepad') !== null);
  if (restoredBefore !== true) await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2500);
  const restored = await page.evaluate(() => ({
    note: document.querySelector('.dsc-notepad') !== null,
    areas: [...document.querySelectorAll('.dsc-notepad-text')].map((node) => node.value),
    images: document.querySelectorAll('.dsc-notepad-image img').length,
  }));
  console.log('RESTORED', JSON.stringify(restored));
  // toggle closed, then open again
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(1200);
  const closed = await page.evaluate(() => document.querySelector('.dsc-notepad') === null);
  console.log('TOGGLED_OFF', closed);
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(1200);
  console.log('TOGGLED_ON_AGAIN', await page.evaluate(() => document.querySelector('.dsc-notepad') !== null));
} finally { await browser.close(); }
