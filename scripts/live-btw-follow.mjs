/**
 * End-to-end follow-up: the second question must see the first one's answer.
 */
import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (typeof AbortSignal.any !== 'function') AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const press = (code, key, extra = {}) => page.evaluate(({ c, k, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true, ...e }));
}, { c: code, k: key, e: extra });
const ask = (text) => page.evaluate((value) => {
  const input = document.querySelector('.dsc-btw-input');
  if (input === null) return false;
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
  setValue.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
  return true;
}, text);
const snap = () => page.evaluate(() => {
  const threads = [...document.querySelectorAll('.dsc-btw-item')];
  return {
    threads: threads.length,
    turns: threads.map((node) => node.querySelectorAll('.dsc-btw-turn').length),
    answers: threads.map((node) => [...node.querySelectorAll('.dsc-btw-answer')].map((a) => (a.textContent ?? '').trim())),
    asking: document.querySelectorAll('.dsc-btw-state').length,
  };
});
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(5000);
  await press('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2000);
  await press('KeyB', 'b', { ctrlKey: true, altKey: true });
  await page.waitForTimeout(600);
  await ask('第一问：请记住数字 42，只回「收到」两个字。');
  await page.waitForTimeout(30000);
  const first = await snap();
  // select the thread with the keyboard, then ask the follow-up
  await page.evaluate(() => document.querySelector('.dsc-btw-item')?.click());
  await page.waitForTimeout(400);
  await ask('我让你记住的数字是多少？只回数字。');
  await page.waitForTimeout(35000);
  const second = await snap();
  console.log('FIRST', JSON.stringify(first));
  console.log('SECOND', JSON.stringify(second));
  const ok = first.threads === 1 && second.threads === 1 && (second.turns[0] ?? 0) === 2
    && JSON.stringify(second.answers[0] ?? []).includes('42');
  console.log('VERDICT', ok ? 'the follow-up sees the first answer ✓' : 'follow-up did not carry the thread ✗');
} finally {
  await browser.close();
}
