import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const modelTitle = () => page.evaluate(() => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '').startsWith('Select model'))?.getAttribute('title') ?? '');
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? '') === 'New session');
    button?.click();
  });
  await page.waitForTimeout(3000);
  const scratch = await page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
  const before = await modelTitle();
  await page.click('button[aria-label^="Select model"]');
  await page.waitForTimeout(1200);
  const options = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"],[role="option"],button')]
    .map((node) => ({ text: (node.textContent ?? '').trim(), role: node.getAttribute('role') ?? '', visible: node.getBoundingClientRect().width > 0 }))
    .filter((entry) => entry.visible && entry.text.length > 2 && entry.text.length < 40 && /Pro|Flash|Sol|GPT|Claude|DeepSeek/i.test(entry.text))
    .slice(0, 12));
  console.log('SCRATCH', scratch, 'MODEL', JSON.stringify(before));
  console.log('OPTIONS', JSON.stringify(options));
} finally { await browser.close(); }
