import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
page.on('console', (m) => { if (m.text().includes('noteSaveDebug')) console.log('CONSOLE', m.text()); });
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  const sid = await page.evaluate(() => { const m = window.__sessionCards.groups()[0].members[0]; return m.sessionId; });
  await page.evaluate((id) => window.__sessionCards.openSession(id), sid);
  await page.waitForTimeout(2500);
  await page.keyboard.press('Alt+KeyO');
  await page.waitForTimeout(2000);
  console.log('LOAD', JSON.stringify(await page.evaluate(() => ({ error: document.querySelector('.dsc-note-error')?.textContent ?? '', areas: document.querySelectorAll('.dsc-note-text').length, text: document.querySelector('.dsc-note-text')?.value ?? '' }))));
  await page.click('.dsc-note-text');
  await page.keyboard.type('debug text');
  await page.waitForTimeout(1500);
  console.log(JSON.stringify(await page.evaluate(() => ({
    status: document.querySelector('.dsc-note-status')?.textContent ?? '',
    error: document.querySelector('.dsc-note-error')?.textContent ?? '',
  }))));
} finally { await browser.close(); }
