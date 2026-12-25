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
  console.log(JSON.stringify(await page.evaluate(() => {
    const flows = [...document.querySelectorAll('[data-slot="conversation.chat.flow"]')];
    const scrollables = [...document.querySelectorAll('div')].filter((n) => {
      const s = getComputedStyle(n);
      return (s.overflowY === 'auto' || s.overflowY === 'scroll') && n.scrollHeight > n.clientHeight + 24 && n.clientHeight > 200;
    }).map((n) => ({ cls: String(n.className).slice(0, 40), top: Math.round(n.scrollTop), h: Math.round(n.scrollHeight), client: Math.round(n.clientHeight), w: Math.round(n.getBoundingClientRect().width), hasFlow: n.querySelector('[data-slot="conversation.chat.flow"]') !== null }));
    const slots = [...new Set([...document.querySelectorAll('[data-slot]')].map((n) => n.getAttribute('data-slot')))].filter((s) => s.includes('conversation')).slice(0, 12);
    return {
      current: window.__sessionCards.currentSessionId(),
      anchor: document.querySelector('.dsc-reading-anchor') !== null,
      flowCount: flows.length,
      flows: flows.map((n) => ({ kids: n.children.length, chars: n.textContent.length })),
      scrollables,
      convoSlots: slots,
    };
  }), null, 1));
} finally { await browser.close(); }
