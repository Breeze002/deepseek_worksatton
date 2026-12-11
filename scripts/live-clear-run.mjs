import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const state = () => page.evaluate(() => ({
  current: window.__sessionCards?.currentSessionId?.() ?? '',
  composerFocused: document.activeElement?.matches?.('[data-composer-input]') ?? false,
  active: document.activeElement?.tagName ?? 'none',
  messageCount: document.querySelectorAll('[data-message-role], .dsh-message').length,
}));
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  // 1. a scratch blank session: never the user's own conversation
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? b.getAttribute('aria-label') ?? '') === 'New session');
    button?.click();
  });
  await page.waitForTimeout(3500);
  const scratch = await state();
  console.log('SCRATCH', JSON.stringify(scratch));
  // 2. clear it
  await page.click('[data-composer-input]');
  await page.keyboard.type('/clear', { delay: 50 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(5000);
  const after = await state();
  console.log('AFTER', JSON.stringify(after));
  console.log('VERDICT', after.current !== scratch.current && after.current.length > 0
    ? `switched to a new Session; composer focused: ${after.composerFocused}`
    : 'no switch happened');
} finally { await browser.close(); }
