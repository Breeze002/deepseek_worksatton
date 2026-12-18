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
  await page.waitForTimeout(8000);
  const clicked = await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '') === 'Automation tasks');
    button?.click();
    return button !== undefined;
  });
  await page.waitForTimeout(2500);
  console.log('CLICKED', clicked);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes('检查主会话并更新任务档案'));
    button?.click();
  });
  await page.waitForTimeout(2500);
  console.log(JSON.stringify(await page.evaluate(() => ({
    buttons2: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => `${(b.getAttribute('title') ?? b.getAttribute('aria-label') ?? '')}:${(b.textContent ?? '').trim().slice(0, 20)}`).slice(0, 30),
    text2: (document.body.innerText ?? '').slice(0, 500).replace(/\n/g, ' | '),
  })), null, 1));
  console.log(JSON.stringify(await page.evaluate(() => ({
    buttons: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => `${(b.getAttribute('title') ?? b.getAttribute('aria-label') ?? '')}:${(b.textContent ?? '').trim().slice(0, 24)}`).slice(0, 40),
    text: (document.body.innerText ?? '').slice(0, 600).replace(/\n/g, ' | '),
  })), null, 1));
} finally { await browser.close(); }
