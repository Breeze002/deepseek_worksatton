import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const shape = () => page.evaluate(() => {
  const scroller = document.querySelector('.wSkVaW_scrollBody') ?? [...document.querySelectorAll('div')].find((n) => n.clientHeight > 400 && /scrollBody/.test(String(n.className)));
  if (scroller === null) return null;
  const describe = (el) => ({ tag: el.tagName, cls: String(el.className).slice(0, 60), attrs: [...el.attributes].map((a) => a.name).filter((n) => /^data-|^aria-|^id$|^role$/.test(n)).slice(0, 8), children: el.children.length });
  return {
    scrollerCls: String(scroller.className),
    direct: [...scroller.children].slice(0, 4).map(describe),
    marked: [...scroller.querySelectorAll('[data-slot]')].slice(0, 8).map((el) => `${el.getAttribute('data-slot')} :: ${String(el.className).slice(0, 30)}`),
    textHead: (scroller.textContent ?? '').replace(/\s+/g, ' ').slice(0, 120),
  };
});
const clickText = (text) => page.evaluate((label) => {
  const b = [...document.querySelectorAll('button,[role="tab"]')].find((n) => n.getBoundingClientRect().width > 0 && (n.textContent ?? '').trim() === label);
  b?.click();
  return b !== undefined;
}, text);
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', altKey: true, bubbles: true })));
  await page.waitForTimeout(2500);
  console.log('CHAT', JSON.stringify(await shape(), null, 1));
  await clickText('Memory');
  await page.waitForTimeout(1800);
  console.log('MEMORY', JSON.stringify(await shape(), null, 1));
} finally { await browser.close(); }
