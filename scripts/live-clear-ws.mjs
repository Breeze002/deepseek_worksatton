import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const snap = () => page.evaluate(() => ({
  current: window.__sessionCards?.currentSessionId?.() ?? '',
  labels: [...document.querySelectorAll('button,[role="combobox"],select')]
    .filter((node) => node.getBoundingClientRect().width > 0)
    .map((node) => (node.getAttribute('title') ?? node.getAttribute('aria-label') ?? node.textContent ?? '').trim())
    .filter((label) => label.length > 0 && label.length < 40)
    .filter((label) => /workspace|人设|preset|工作区|Flash|Pro|深度|Standard|Choose/i.test(label))
    .slice(0, 12),
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  const clicked = await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? b.getAttribute('aria-label') ?? '') === 'New session in huifeng.yan');
    button?.click();
    return button !== undefined;
  });
  await page.waitForTimeout(3500);
  const before = await snap();
  await page.click('[data-composer-input]');
  await page.keyboard.type('/clear', { delay: 50 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(5000);
  const after = await snap();
  console.log('CLICKED_WS', clicked);
  console.log('BEFORE', JSON.stringify(before));
  console.log('AFTER ', JSON.stringify(after));
} finally { await browser.close(); }
