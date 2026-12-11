import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const snap = () => page.evaluate(() => {
  const text = (document.body.innerText ?? '').replace(/\s+/g, ' ');
  const current = window.__sessionCards?.currentSessionId?.() ?? '';
  // the sidebar groups sessions under their workspace; find where the current session row lives
  const rows = [...document.querySelectorAll('[data-session-id], [data-testid*="session"], .bhn1Oq_row, [class*="row"]')]
    .filter((node) => (node.getAttribute?.('data-session-id') ?? '') === current)
    .map((node) => node.closest('[data-workspace-id]')?.getAttribute('data-workspace-id') ?? 'unknown');
  return {
    current,
    inWorkspace: rows,
    presetByDir: text.includes('主Agent'),
    hasPresetPicker: /Select (an? )?(agent )?preset|Choose (an? )?(agent )?preset|选择人设/i.test(text),
    hasWorkspacePicker: /Choose workspace|Select workspace|选择工作区/i.test(text),
    promptReady: document.querySelector('[data-composer-input]')?.getAttribute('contenteditable') === 'true',
    text: text.slice(0, 160),
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('title') ?? '') === 'New session');
    button?.click();
  });
  await page.waitForTimeout(3500);
  console.log('BEFORE', JSON.stringify(await snap()));
  await page.click('[data-composer-input]');
  await page.keyboard.type('/clear', { delay: 50 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(5000);
  console.log('AFTER ', JSON.stringify(await snap()));
} finally { await browser.close(); }
