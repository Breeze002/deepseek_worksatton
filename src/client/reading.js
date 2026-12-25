/**
 * Reading memory.
 *
 * Every Session's place in its conversation is remembered, and while the reader is *not* at the
 * bottom that place is held even as the answer streams in — the shell otherwise pulls the view down
 * to the newest output. Being at the bottom is left entirely to the shell, so live streaming keeps
 * following along as usual.
 *
 * The conversation's scroller is found from the page itself (the shell exposes it through no
 * plugin contract): the tallest scrollable, tall-enough element outside this plugin's own panel.
 */
import { setReadingGesture } from './state.js';

const BOTTOM_SLACK = 24;
const MIN_VIEWPORT = 200;
const SCROLL_KEYS = new Set(['PageUp', 'PageDown', 'Home', 'End', 'Space', 'ArrowUp', 'ArrowDown']);
/** A message was sent: the drafting field went from real text to empty (works for every send path). */
const MIN_SENT_LENGTH = 2;
/** A gesture owns the scrolls that follow it within this window. */
const DRIVING_MS = 200;
/** Output arriving is what makes the shell scroll: a scroll that follows growth is its follow. */
const GROWTH_PX = 8;

export function createReadingMemory(deps) {
  const memory = new Map(); // sessionId -> scrollTop, only while the reader is not at the bottom
  const drafts = new WeakMap(); // drafting field -> its last value
  let scroller = null;
  let frame = 0;
  let current = null;
  let pinned = null; // session whose place is held: after sending, and wherever the user scrolls to
  let ourWrite = false; // a scroll event we caused ourselves must not be read as the user's
  let remountUntil = 0; // while a rebuilt/returned conversation is being put back in place
  let lostScroller = false; // the chat view went away (Memory/Trajectory) and is expected back
  let userDriving = false; // a scroll gesture is in flight, so the reader owns the place
  let clickDrivingUntil = 0; // a click in the conversation (e.g. back-to-bottom) owns the following scrolls
  let wantsBottom = false; // a click started a jump to the bottom (it may land a moment later)
  let wantsBottomTimer = 0;
  let userDrivingTimer = 0;
  let lastScrollHeight = 0;
  let lastFlow = null; // the chat flow element we last saw
  let lastFirstChild = null; // its first message: a new first child means older history was prepended
  let adoptUntil = 0; // right after a prepend the shell's anchor scroll is adopted, never undone
  let lastState = ''; // so the diagnostic only reports when the recognition changes
  let lastGestureReport = 0;
  const driving = () => userDriving === true || Date.now() < clickDrivingUntil;

  /**
   * The conversation's scroller, found from the header anchor this plugin places: the tallest
   * scrollable region below it that spans the main column. Without the anchor nothing is touched —
   * guessing from geometry alone once grabbed an unrelated pane and fought the user's scrolling.
   */
  /**
   * Whether this scroll box is showing the conversation itself. The shell reuses one scroll box for
   * every conversation view (Chat, Memory, Trajectory …) and swaps its content; only the chat view
   * carries the chat flow slot. Without this check, scrolling on the Memory view was recorded as the
   * reader's place in the chat and switching back jumped there.
   */
  const carriesChat = (node) => typeof node?.querySelector === 'function'
    && node.querySelector('[data-slot="conversation.chat.flow"]') !== null;

  const beginRemountRestore = (node) => {
    remountUntil = Date.now() + 2500;
    const saved = current === null ? undefined : memory.get(current);
    if (saved === undefined) return;
    const deadline = Date.now() + 2500;
    const restore = () => {
      // A gesture hands the place back to the reader; the loop stops fighting them.
      if (node.isConnected !== true || Date.now() > deadline || userDriving === true) return;
      const ready = node.scrollHeight > node.clientHeight + 8;
      if (ready && Math.abs(node.scrollTop - saved) > 1) write(node, saved);
      if (ready && Math.abs(node.scrollTop - saved) <= 1) return;
      window.requestAnimationFrame(restore);
    };
    window.requestAnimationFrame(restore);
  };

  const conversationScroller = () => {
    if (scroller !== null && scroller.isConnected === true && carriesChat(scroller)) return scroller;
    const previous = scroller;
    if (previous !== null) lostScroller = true;
    scroller = null;
    const anchor = document.querySelector('.dsc-reading-anchor');
    if (anchor === null) {
      if (lastState !== 'no-anchor') {
        lastState = 'no-anchor';
        report('no-anchor');
      }
      return null;
    }
    const anchorBox = anchor.getBoundingClientRect();
    const minWidth = Math.max(360, window.innerWidth * 0.5);
    let best = null;
    for (const node of document.querySelectorAll('div')) {
      if (typeof node.closest === 'function' && node.closest('.dsc-member-panel') !== null) continue;
      if (carriesChat(node) !== true) continue;
      if (node.scrollHeight <= node.clientHeight + BOTTOM_SLACK) continue;
      if (node.clientHeight < MIN_VIEWPORT) continue;
      const style = getComputedStyle(node);
      if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') continue;
      const box = node.getBoundingClientRect();
      if (box.width < minWidth) continue;
      if (box.top < anchorBox.top) continue; // the conversation sits below its header
      if (best === null || node.clientHeight > best.clientHeight) best = node;
    }
    scroller = best;
    if (best !== null) {
      const returned = (previous !== null && best !== previous) || (previous === null && lostScroller === true);
      lostScroller = false;
      if (returned) {
        // Returned from another conversation view (or a rebuilt chat): the scroll box may start at
        // 0 or be reset while the content renders. Put the reader back and ignore the reset's
        // scroll event for a while, as the shell may reset late on a long conversation.
        beginRemountRestore(best);
      }
    }
    const state = best === null ? 'no-scroller' : 'scroller';
    if (state !== lastState) {
      lastState = state;
      report(state);
    }
    return scroller;
  };

  const atBottom = (node) => node.scrollHeight - node.scrollTop - node.clientHeight <= BOTTOM_SLACK;

  const remember = (sessionId, node) => {
    if (sessionId === null || sessionId === undefined || node === null || node === undefined) return;
    // A view that cannot scroll yet is a conversation still being rendered, not a place the reader
    // chose. Recording its 0 is what made a later visit jump to the very beginning.
    if (node.scrollHeight <= node.clientHeight + 8) {
      memory.delete(sessionId);
      return;
    }
    if (atBottom(node)) memory.delete(sessionId);
    else memory.set(sessionId, node.scrollTop);
  };

  /**
   * After sending, the view must stay at the beginning of the reply rather than following it: the
   * place is pinned, and the shell's own scroll-to-newest is undone until the user scrolls again.
   */
  const report = (note) => {
    const node = conversationScroller();
    const anchor = document.querySelector('.dsc-reading-anchor');
    const shape = node === null ? 'none' : `${Math.round(node.clientWidth)}x${Math.round(node.clientHeight)}/${Math.round(node.scrollHeight)}`;
    deps.publish?.(`sessionCardsReading=${note}:sid=${String(current)}:pin=${String(pinned)}:drive=${userDriving ? 'y' : 'n'}:anchor=${anchor === null ? 'no' : 'yes'}:scroller=${shape}:at=${node === null ? '-' : Math.round(node.scrollTop)}`);
  };

  const isTextField = (target) =>
    target instanceof HTMLTextAreaElement
    || (target instanceof HTMLInputElement && ['text', 'search', 'url', 'email', ''].includes(target.type))
    || target?.isContentEditable === true;

  const pin = () => {
    const node = conversationScroller();
    if (node === null || current === null) return;
    memory.set(current, node.scrollTop);
    pinned = current;
    report(`pinned@${Math.round(node.scrollTop)}`);
  };

  const write = (node, value) => {
    ourWrite = true;
    node.scrollTop = value;
    // A timer, not a frame: a throttled or background page may not run animation frames at all, and
    // a flag that never clears would silently ignore every later scroll.
    window.setTimeout(() => {
      ourWrite = false;
    }, 0);
  };

  /**
   * Did the transcript's head change since last time? Loading older history prepends a message:
   * the shell then anchors the same visible messages by moving scrollTop down. That new scrollTop
   * is the reader's place — pulling it back to the old number would jump to older history.
   */
  const syncFlow = (node) => {
    const flow = node.querySelector('[data-slot="conversation.chat.flow"]');
    const first = flow === null ? null : flow.firstElementChild;
    if (flow !== lastFlow) {
      lastFlow = flow;
      lastFirstChild = first;
      return 'rebuilt';
    }
    if (first !== lastFirstChild) {
      lastFirstChild = first;
      adoptUntil = Date.now() + 600;
      return 'prepend';
    }
    return 'same';
  };

  /** Put the reader back where they were; a no-op unless that place is remembered. */
  const hold = (source = 'call') => {
    const node = conversationScroller();
    if (node === null || current === null) return;
    const saved = memory.get(current);
    if (saved === undefined) return;
    const kind = syncFlow(node);
    if (kind === 'prepend' || Date.now() < adoptUntil || Date.now() < clickDrivingUntil) {
      memory.set(current, node.scrollTop);
      lastScrollHeight = node.scrollHeight;
      return;
    }
    if (kind === 'rebuilt') return; // a remount restore puts the place back
    if (wantsBottom === true) {
      if (atBottom(node)) {
        memory.delete(current);
        pinned = null;
        wantsBottom = false;
      } else {
        memory.set(current, node.scrollTop);
      }
      lastScrollHeight = node.scrollHeight;
      return;
    }
    if (Math.abs(node.scrollTop - saved) > 1) write(node, saved);
  };

  const schedule = () => {
    if (frame !== 0) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      hold('frame');
    });
  };

  const enter = (sessionId) => {
    const next = sessionId ?? null;
    if (next === current) return;
    wantsBottom = false;
    remember(current, conversationScroller());
    current = next;
    scroller = null; // the shell may have rebuilt the conversation on the way in
    const saved = current === null ? undefined : memory.get(current);
    if (saved === undefined) return;
    // Entering lands at the bottom; hold the remembered place until the transcript has rendered.
    // A fixed frame budget was too short for a long conversation: the restore gave up and the reader
    // was left at the top, which read as "it jumped to the beginning by itself".
    const deadline = Date.now() + 2500;
    const restore = () => {
      const node = conversationScroller();
      if (node === null || Date.now() > deadline) return;
      const ready = node.scrollHeight > node.clientHeight + 8;
      if (ready && Math.abs(node.scrollTop - saved) > 1) node.scrollTop = saved;
      if (ready && Math.abs(node.scrollTop - saved) <= 1) return;
      window.requestAnimationFrame(restore);
    };
    window.requestAnimationFrame(restore);
  };

  const onScroll = (event) => {
    const node = event.target;
    if (node !== conversationScroller() || ourWrite) return;
    // A freshly rebuilt / returned conversation fires a scroll event from its reset to 0 (possibly
    // late on a long history). That is not the reader's position: restore the remembered place
    // instead of recording the 0, unless the reader is already driving the view themselves.
    if (Date.now() < remountUntil && driving() !== true) {
      hold();
      return;
    }
    const prepended = syncFlow(node);
    if (prepended === 'prepend' || Date.now() < adoptUntil) {
      // Older history arrived and the shell moved scrollTop to keep the visible messages: adopt it.
      if (current !== null) memory.set(current, node.scrollTop);
      pinned = current;
      lastScrollHeight = node.scrollHeight;
      return;
    }
    if (wantsBottom === true) {
      // A click asked for the bottom (the shell may land there a moment later): follow it there.
      if (atBottom(node)) {
        if (current !== null) memory.delete(current);
        pinned = null;
        wantsBottom = false;
        report('bottom');
      } else if (current !== null) {
        memory.set(current, node.scrollTop);
        pinned = current;
      }
      lastScrollHeight = node.scrollHeight;
      return;
    }
    const saved = current === null ? undefined : memory.get(current);
    const grew = node.scrollHeight > lastScrollHeight + GROWTH_PX;
    lastScrollHeight = node.scrollHeight;
    if (driving() && saved !== undefined) {
      // The shell scrolls only because output arrived, so a downward jump that follows growth is its
      // follow and gets undone; anything else within the gesture window is the reader's own and the
      // pin moves with them. The bottom always hands control back.
      // Synchronous and reliable: the shell scrolls only after output made the content taller, while
      // the reader's own scrolling cannot change scrollHeight at all.
      // Reaching the bottom is always the reader's call (the back-to-bottom button scrolls there
      // while output may also have just grown): hand control back instead of holding the old place.
      if (atBottom(node)) {
        memory.delete(current);
        pinned = null;
        report('bottom');
        return;
      }
      const followsGrowth = grew && node.scrollTop - saved > 40;
      if (followsGrowth) {
        hold('scroll-growth');
        return;
      }
      memory.set(current, node.scrollTop);
      pinned = current;
      onUserScroll(); // extend the window while they keep scrolling
      return;
    }
    if (pinned !== null && pinned === current) {
      // The shell scrolled to the newest output on its own; that must not win.
      hold('scroll-pinned');
      return;
    }
    remember(current, node);
  };

  /** A scroll gesture: the reader drives from here, and the pin follows them instead of fighting. */
  const onUserScroll = () => {
    const now = Date.now();
    if (now - lastGestureReport > 150) {
      lastGestureReport = now;
      report('gesture'); // throttled: enough for diagnosis without spamming the marker
    }
    userDriving = true;
    window.clearTimeout(userDrivingTimer);
    userDrivingTimer = window.setTimeout(() => {
      userDriving = false;
    }, DRIVING_MS);
  };
  const onInput = (event) => {
    const target = event.target;
    if (target === null || target === undefined) return;
    const value = typeof target.value === 'string' ? target.value : target.textContent ?? '';
    const previous = drafts.get(target) ?? '';
    drafts.set(target, value);
    if (previous.trim().length >= MIN_SENT_LENGTH && value.trim() === '') pin();
  };
  const onKeyDown = (event) => {
    if (isTextField(event.target)) {
      // Enter sends the draft (the shell may clear the field without firing `input`), so this is the
      // trigger that does not depend on that event.
      if (event.key === 'Enter' && event.shiftKey !== true && event.metaKey !== true && event.ctrlKey !== true && event.altKey !== true) {
        window.setTimeout(pin, 0);
      }
      return;
    }
    if (SCROLL_KEYS.has(event.key) && event.metaKey !== true && event.ctrlKey !== true) {
      onUserScroll();
    }
  };

  const observer = typeof MutationObserver === 'function' ? new MutationObserver(() => hold('observer')) : null;
  observer?.observe(document.body, { childList: true, subtree: true, characterData: true });
  document.addEventListener('scroll', onScroll, true);
  const onWheelDirection = (event) => {
    if (event.deltaY < 0 && wantsBottom === true) wantsBottom = false;
  };
  document.addEventListener('wheel', onWheelDirection, { passive: true, capture: true });
  document.addEventListener('wheel', onUserScroll, { passive: true, capture: true });
  document.addEventListener('touchmove', onUserScroll, { passive: true, capture: true });
  document.addEventListener('input', onInput, true);
  document.addEventListener('keydown', onKeyDown, true);
  setReadingGesture(onUserScroll); // the keyboard layer reports real scroll gestures
  const onPointerDown = (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('.dsc-member-panel, .dsc-root') !== null) return;
    const node = conversationScroller();
    if (node === null) return;
    // Any click in the conversation (the "back to bottom" button included) is the reader taking
    // over, not only a click on the scroller itself; otherwise that button's scroll was held back.
    if (target === node || node.contains(target) || target.closest('[data-slot="main.conversation"]') !== null) {
      // A click can start a smooth scroll (the shell's back-to-bottom button does): own the scrolls
      // that follow it rather than letting the remembered place pull the view back.
      clickDrivingUntil = Date.now() + 800;
      if (target.closest('button, a, [role="button"]') !== null) {
        wantsBottom = true;
        window.clearTimeout(wantsBottomTimer);
        wantsBottomTimer = window.setTimeout(() => { wantsBottom = false; }, 4000);
      }
      onUserScroll();
    }
  };
  document.addEventListener('pointerdown', onPointerDown, true);
  const unsubscribe = deps.subscribeCurrentSession(() => enter(deps.currentSessionId()));
  enter(deps.currentSessionId());

  return () => {
    observer?.disconnect();
    document.removeEventListener('scroll', onScroll, true);
    document.removeEventListener('wheel', onWheelDirection, true);
    document.removeEventListener('wheel', onUserScroll, true);
    document.removeEventListener('touchmove', onUserScroll, true);
    document.removeEventListener('input', onInput, true);
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    window.clearTimeout(userDrivingTimer);
    window.clearTimeout(wantsBottomTimer);
    unsubscribe();
    if (frame !== 0) window.cancelAnimationFrame(frame);
  };
}
