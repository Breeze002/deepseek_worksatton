import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  if (typeof Promise.withResolvers !== 'function') Promise.withResolvers = () => { let r, j; const promise = new Promise((a, b) => { r = a; j = b; }); return { promise, resolve: r, reject: j }; };
  if (!AbortSignal.any) AbortSignal.any = (s) => { const c = new AbortController(); const a = () => c.abort(); for (const x of s) { if (x.aborted) { a(); break; } x.addEventListener('abort', a, { once: true }); } return c.signal; };
});
const key = (code, k, extra = {}) => page.evaluate(({ c, keyName, e }) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: keyName, bubbles: true, ...e }));
}, { c: code, keyName: k, e: extra });
const order = () => page.evaluate(() => [...document.querySelectorAll('.dsc-mp-notices .dsc-notice')].map((n) => ({
  id: n.getAttribute('data-notice-session'),
  cls: n.className.replace('dsc-notice ', '').trim(),
  selected: n.classList.contains('is-selected'),
  alias: (n.querySelector('.dsc-notice-alias')?.textContent ?? '').trim(),
})));
const send = async (sessionId, switchTo) => {
  await page.evaluate((id) => window.__sessionCards.openSession(id), sessionId);
  await page.waitForTimeout(2500);
  await page.click('[data-composer-input]');
  await page.keyboard.type('请只回复：ok');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await page.evaluate((id) => window.__sessionCards.openSession(id), switchTo);
};
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__sessionCards !== undefined, undefined, { timeout: 60000 });
  await page.waitForTimeout(8000);
  await key('Digit1', '1', { altKey: true });
  await page.waitForTimeout(2200);
  const members = await page.evaluate(() => {
    const groups = window.__sessionCards.groups();
    const blanks = []; let other = null;
    for (const g of groups) for (const m of g.members ?? []) {
      if (/ 空白$/.test(m.alias) && blanks.length < 2) blanks.push(m);
      if (other === null && !/ 空白$/.test(m.alias)) other = m;
    }
    return { x: blanks[0], y: blanks[1], other };
  });
  console.log('MEMBERS', members.x?.alias, '|', members.y?.alias, '| other', members.other?.alias);
  if (members.x === undefined || members.y === undefined || members.other === undefined) process.exit(0);
  await send(members.x.sessionId, members.other.sessionId);
  // wait for X's unread done notice
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(1500);
    const list = await order();
    if (list.some((n) => n.id === members.x.sessionId && n.cls.includes('is-done'))) break;
  }
  console.log('AFTER_X', JSON.stringify(await order()));
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(500);
  const before = await order();
  console.log('MODE_ON', JSON.stringify(before));
  // second unread unread arrives; without pinning it would jump above the selected X
  await send(members.y.sessionId, members.other.sessionId);
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(1500);
    const list = await order();
    if (list.some((n) => n.id === members.y.sessionId && n.cls.includes('is-done'))) break;
  }
  const pinned = await order();
  console.log('AFTER_Y_SELECTED', JSON.stringify(pinned));
  const keep = pinned[0]?.id === before[0]?.id && pinned[0]?.selected === true;
  console.log('PIN_VERDICT', keep ? 'selected stayed on top ✓' : 'selected moved ✗');
  await key('KeyI', 'i', { altKey: true });
  await page.waitForTimeout(500);
  const released = await order();
  console.log('MODE_OFF', JSON.stringify(released));
  console.log('RELEASE_VERDICT', released[0]?.id !== before[0]?.id ? 'order refreshed after leaving the mode ✓' : 'not refreshed ✗');
} finally { await browser.close(); }
