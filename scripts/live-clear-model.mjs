import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const current = () => page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
const modelLabel = () => page.evaluate(() => {
  const button = [...document.querySelectorAll('button')].find((node) => /DeepSeek|GPT|Claude|·/.test(node.textContent ?? '') && (node.textContent ?? '').length < 40);
  return button?.textContent?.trim() ?? '';
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? '') === 'New session');
    button?.click();
  });
  await page.waitForTimeout(3000);
  const scratch = await current();
  const startLabel = await modelLabel();
  // open the model menu and pick something that is not the current choice
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((node) => /·/.test(node.textContent ?? '') && (node.textContent ?? '').length < 40);
    button?.click();
  });
  await page.waitForTimeout(1200);
  const options = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"], [role="option"], button')]
    .map((node) => (node.textContent ?? '').trim())
    .filter((text) => /Pro|Flash|GPT|Sol|Claude/i.test(text) && text.length < 40)
    .slice(0, 12));
  console.log('SCRATCH', scratch, 'LABEL', JSON.stringify(startLabel));
  console.log('OPTIONS', JSON.stringify(options));
} finally { await browser.close(); }
