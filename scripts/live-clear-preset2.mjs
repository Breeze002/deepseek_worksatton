import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const current = () => page.evaluate(() => window.__sessionCards?.currentSessionId?.() ?? '');
const presetLabel = () => page.evaluate(() => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? '') === 'Choose the agent preset for your new task')?.textContent?.trim() ?? '');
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
  await page.click('button[title="Choose the agent preset for your new task"]');
  await page.waitForTimeout(1200);
  const picked = await page.evaluate(() => {
    const target = [...document.querySelectorAll('[role="menuitem"],[role="option"]')]
      .find((node) => (node.textContent ?? '').trim().startsWith('执行者'));
    target?.click();
    return target !== undefined;
  });
  await page.waitForTimeout(2500);
  const afterPick = await presetLabel();
  await page.click('[data-composer-input]');
  await page.keyboard.type('/clear', { delay: 60 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(8000);
  const after = await current();
  const presetAfter = await presetLabel();
  console.log('SCRATCH', scratch);
  console.log('PICKED', picked, 'LABEL_AFTER_PICK', JSON.stringify(afterPick));
  console.log('AFTER', after, 'PRESET_AFTER', JSON.stringify(presetAfter));
} finally { await browser.close(); }
