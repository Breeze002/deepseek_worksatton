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
  await page.evaluate(() => {
    const first = document.querySelector('.dsc-notice');
    if (first !== null) window.__sessionCards.openSession(first.getAttribute('data-notice-session'));
  });
  await page.waitForTimeout(3000);
  const out = await page.evaluate(() => {
    const current = window.__sessionCards.currentSessionId();
    const index = window.__sessionCards.sessionIndex();
    const groups = window.__sessionCards.groups();
    const notices = [...document.querySelectorAll('.dsc-notice')].map((n) => ({ session: n.getAttribute('data-notice-session'), text: n.textContent.trim().slice(0, 30), cls: n.classList.contains('is-running') ? 'running' : n.classList.contains('is-done') ? 'done' : n.classList.contains('is-waiting') ? 'waiting' : '?' }));
    let currentMember = null;
    for (const g of groups) for (const m of g.members ?? []) if (m.sessionId === current) currentMember = m.alias;
    return { current: current.slice(0, 24), currentMember, currentStatus: { running: index[current]?.running, completed: index[current]?.completed ?? null }, noticeCount: notices.length, includesCurrent: notices.some((n) => n.session === current), notices };
  });
  console.log(JSON.stringify(out));
} finally { await browser.close(); }
