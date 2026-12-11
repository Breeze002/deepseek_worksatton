import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const sample = () => page.evaluate(() => {
  const composer = document.querySelector('[data-composer-input]');
  return {
    current: (window.__sessionCards?.currentSessionId?.() ?? '').slice(0, 20),
    editable: composer?.getAttribute('contenteditable') === 'true',
    focused: document.activeElement === composer,
    gate: [...document.querySelectorAll('button')].some((b) => /Choose workspace|Select workspace|Choose a workspace/i.test(`${b.getAttribute('title') ?? ''} ${b.textContent ?? ''}`)),
    indexSize: Object.keys(window.__sessionCards?.sessionIndex?.() ?? {}).length,
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? '') === 'New session in skill-hub');
    button?.click();
  });
  await page.waitForTimeout(3000);
  console.log('BEFORE', JSON.stringify(await sample()));
  await page.click('[data-composer-input]');
  await page.keyboard.type('/clear', { delay: 60 });
  await page.keyboard.press('Enter');
  for (const wait of [800, 1500, 3000, 6000, 9000]) {
    await page.waitForTimeout(wait === 800 ? 800 : 1000);
    console.log(`T+${wait}`, JSON.stringify(await sample()));
  }
} finally { await browser.close(); }
