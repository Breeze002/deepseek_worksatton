/**
 * Keep the keyboard in the conversation when a Session is entered.
 *
 * With a file or a subagent open on the right, entering a Session could leave the focus there, so
 * typing and the wheel acted on the right pane. The conversation is located from this plugin's own
 * header anchor — the same way the reading memory finds the scroller — so no shell class name is
 * involved, and the focus is only moved when it is *outside* the conversation: clicking into the
 * right pane deliberately is never undone.
 */
import { reportDiagnostic } from './diagnostics.js';

/**
 * The conversation's scroller.
 *
 * The header and the scroller are *siblings* in the real DOM, so an ancestor walk finds nothing;
 * this is the same geometric rule the reading memory uses (the tallest scrollable region below this
 * plugin's own header anchor, spanning the main column), which is verified against the live app.
 */
export function conversationRegion() {
  const anchor = document.querySelector('.dsc-reading-anchor');
  if (anchor === null) return null;
  const anchorBox = anchor.getBoundingClientRect();
  const minWidth = Math.max(360, window.innerWidth * 0.5);
  let best = null;
  for (const node of document.querySelectorAll('div')) {
    if (node.closest('.dsc-member-panel') !== null) continue;
    if (node.scrollHeight <= node.clientHeight) continue;
    if (node.clientHeight < 200) continue;
    const style = getComputedStyle(node);
    if (style.overflowY !== 'auto' && style.overflowY !== 'scroll' && style.overflowY !== 'overlay') continue;
    const box = node.getBoundingClientRect();
    if (box.width < minWidth) continue;
    if (box.top < anchorBox.top) continue;
    if (best === null || node.clientHeight > best.clientHeight) best = node;
  }
  return best;
}

/** The composer in the conversation's own column: the shell puts it below the scroller. */
export const composerIn = (region) => {
  if (region === null || region === undefined) return null;
  // The shell marks its composer explicitly. Relying on geometry alone missed it in this layout, and
  // the fallback then focused the scroller — whose default focus ring is the blue box the reader saw.
  const marked = [...document.querySelectorAll('[data-composer-input]')]
    .find((node) => node.closest('.dsc-member-panel') === null && node.getBoundingClientRect().width > 0);
  if (marked !== undefined) return marked;
  const box = region.getBoundingClientRect();
  let best = null;
  for (const node of document.querySelectorAll('[contenteditable="true"], textarea')) {
    if (node.closest('.dsc-member-panel') !== null) continue;
    const rect = node.getBoundingClientRect();
    if (rect.width === 0) continue;
    if (rect.left < box.left - 40 || rect.right > box.right + 40) continue;
    if (rect.top < box.bottom - 80) continue;
    if (best === null || rect.top < best.getBoundingClientRect().top) best = node;
  }
  return best;
};

/**
 * Focus the conversation's composer without needing the scroller.
 *
 * Used after a click on this plugin's own surfaces: the board may be the visible panel, so there is
 * no conversation region to search, yet the Session being opened has a composer.
 */

/**
 * Put the keyboard back in the conversation.
 *
 * @returns which route was taken, for the markers: `already-left` means it was left alone.
 */
const composerNode = () => {
  const candidates = [...document.querySelectorAll('[data-composer-input]')]
    .filter((node) => node.closest('.dsc-member-panel') === null);
  return candidates.find((node) => node.getBoundingClientRect().width > 0) ?? candidates[0] ?? null;
};

/** Put the caret after the existing draft instead of at its start (the browser's default on focus). */
const placeCaretAtEnd = (node) => {
  if (node === null || node === undefined) return;
  const tag = node.tagName;
  if (tag === 'TEXTAREA' || tag === 'INPUT') {
    try {
      const end = node.value?.length ?? 0;
      node.setSelectionRange(end, end);
    } catch {
      /* some input types do not expose a selection range */
    }
    return;
  }
  if (node.isContentEditable === true) {
    const selection = window.getSelection();
    if (selection === null) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }
};

export const focusComposer = (atEnd = false) => {
  const composer = composerNode();
  if (composer === null) return false;
  composer.focus({ preventScroll: true });
  if (atEnd === true) placeCaretAtEnd(composer);
  return document.activeElement === composer;
};

export const focusConversation = (region) => {
  // Try the marked composer first: scanning every div for the region is the expensive part, and it
  // is only needed when the shell's own marker is missing.
  if (focusComposer() === true) return 'composer';
  const area = region === undefined ? conversationRegion() : region;
  if (area === null) return 'no-region';
  const active = document.activeElement;
  if (active !== null && active !== undefined && area.contains(active)) return 'already-left';
  const composer = composerIn(area);
  if (composer !== null) {
    composer.focus({ preventScroll: true });
    return 'composer';
  }
  // No composer found: leave the focus alone. Focusing the scroller drew a focus ring around the
  // conversation, which reads as a selection box and does not accept typing.
  return 'no-composer';
};

/**
 * Move the focus into the conversation whenever the visible Session changes.
 *
 * @param deps.currentSessionId - reads the Session the main view shows.
 * @param deps.subscribe - subscribes to that changing; returns its disposer.
 * @param deps.publish - inspection marker.
 */
export const createFocusKeeper = (deps = {}) => {
  let last = null;
  const apply = () => {
    const current = deps.currentSessionId?.() ?? null;
    if (current === null || current === last) return;
    last = current;
    // Two frames: the shell renders the entered Session (and its composer) after the switch.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        attempt(3); // three tries, then report whatever happened
      });
    });
  };
  /**
   * Try for a short while: the shell may render the conversation's composer a few frames after the
   * Session itself, and a single attempt then leaves the caret outside it.
   */
  const attempt = (tries) => {
    const outcome = focusConversation();
    if (outcome === 'composer' || outcome === 'already-left') {
      deps.publish?.(`sessionCardsFocus=${outcome}`.slice(0, 160));
      return;
    }
    if (tries <= 0) {
      deps.publish?.(`sessionCardsFocus=${outcome}`.slice(0, 160));
      return;
    }
    window.setTimeout(() => attempt(tries - 1), 200);
  };
  const unsubscribe = deps.subscribe?.(apply);
  return { apply, attempt, stop: () => unsubscribe?.() };
};

export { reportDiagnostic };

/**
 * Hand the keyboard back to the conversation after this plugin opened a Session.
 *
 * Both the cover and the board open Sessions, and both used to leave the focus on the row or button
 * that was clicked. Retry across the shell's re-render, and drop a button focus this plugin caused
 * before trying.
 */
export const pullFocusToComposer = (delays = [0, 200, 600], atEnd = false) => {
  for (const delay of delays) {
    window.setTimeout(() => {
      const active = document.activeElement;
      const ours = active !== null && active !== undefined
        && typeof HTMLElement !== 'undefined' && active instanceof HTMLElement
        && active.tagName === 'BUTTON'
        && active.closest('.dsc-root, .dsc-member-panel') !== null;
      if (ours === true) active.blur();
      if (focusComposer(atEnd) !== true) focusConversation();
    }, delay);
  }
};
