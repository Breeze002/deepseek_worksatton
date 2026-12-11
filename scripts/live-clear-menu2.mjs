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
  await page.waitForTimeout(6000);
  await page.click('[data-composer-input]');
  await page.keyboard.type('/clear', { delay: 60 });
  await page.waitForTimeout(1500);
  const hits = await page.evaluate(() => [...document.querySelectorAll('*')]
    .filter((node) => node.children.length === 0 && /clear/i.test(node.textContent ?? ''))
    .map((node) => ({ text: (node.textContent ?? '').trim().slice(0, 60), tag: node.tagName, cls: (node.className || '').toString().slice(0, 40) }))
    .slice(0, 12));
  const composerText = await page.evaluate(() => document.querySelector('[data-composer-input]')?.textContent ?? '');
  console.log('HITS', JSON.stringify(hits));
  console.log('COMPOSER', JSON.stringify(composerText.slice(0, 40)));
} finally { await browser.close(); }
