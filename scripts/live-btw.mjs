/**
 * Open the side-question overlay on the running GUI and report what it shows.
 * The main session's log file is inspected from bash around this run: a side question must not write.
 */
import { chromium } from 'playwright';
const url = process.argv[2];
const question = process.argv[3] ?? '现在状态如何？';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (typeof AbortSignal.any !== 'function') AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  // Enter a member Session so the plugin's `main` registration is mounted with a context.
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2500);
  // Keyboard only now: a synthetic chord reaches the page handler the same way a real one does.
  await press('KeyB', 'b', { ctrlKey: true, altKey: true });
  await page.waitForTimeout(800);
  const opened = await page.evaluate(() => document.querySelector('.dsc-btw') !== null);
  const askOnce = async (text) => {
    await page.evaluate((value) => {
      const input = document.querySelector('.dsc-btw-input');
      if (input === null) return;
      const setValue = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
      setValue.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    }, text);
  };
  await askOnce(question);
  await page.waitForTimeout(600);
  const typed = await page.evaluate(() => document.querySelectorAll('.dsc-btw-item').length >= 1);
  
  await page.waitForTimeout(40000);
  const result = await page.evaluate(() => {
    const root = document.querySelector('.dsc-btw');
    return {
      present: root !== null,
      state: root?.querySelector('.dsc-btw-state')?.textContent ?? null,
      error: root?.querySelector('.dsc-error')?.textContent ?? null,
      answer: (root?.querySelector('.dsc-btw-answer')?.textContent ?? '').slice(0, 300),
      items: root === null ? 0 : root.querySelectorAll('.dsc-btw-item').length,
      answers: root === null ? [] : [...root.querySelectorAll('.dsc-btw-answer')].map((node) => (node.textContent ?? '')),
    };
  });
  console.log('RESULT', JSON.stringify({ opened, typed, ...result }));
  console.log('VERDICT-ITEMS', JSON.stringify(result.answers));
  console.log('VERDICT', result.answer.length > 0
    ? 'answered inside the overlay ✓'
    : result.error !== null ? `refused with a readable reason: ${result.error}` : 'still waiting (no answer, no error)');
} finally {
  await browser.close();
}
