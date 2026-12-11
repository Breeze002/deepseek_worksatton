import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const state = () => page.evaluate(() => ({
  current: (window.__sessionCards?.currentSessionId?.() ?? '').slice(0, 24),
  composer: document.activeElement?.matches?.('[data-composer-input]') ?? false,
  active: document.activeElement?.tagName ?? 'none',
  model: document.querySelector('[data-model-selection]')?.textContent ?? document.body.textContent.match(/deepseek[-\w.]*/)?.[0] ?? '',
  empty: (document.querySelector('[data-composer-input]')?.textContent ?? '').length,
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  const buttons = await page.evaluate(() => [...document.querySelectorAll('button')]
    .map((b) => b.getAttribute('title') ?? b.getAttribute('aria-label') ?? '')
    .filter((t) => /session|新会话|New/i.test(t)).slice(0, 10));
  console.log('BUTTONS', JSON.stringify(buttons));
  const before = await state();
  console.log('BEFORE', JSON.stringify(before));
} finally { await browser.close(); }
