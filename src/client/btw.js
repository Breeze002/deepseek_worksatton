/**
 * Side questions (`/btw`): forks of a conversation, answered beside it, one thread per question.
 *
 * Scoped to a Session: the panel belongs to the conversation that opened it, its drafts and threads
 * stay there, and nothing shows over another conversation.
 *
 * Follow-ups re-fork with that thread's own history pasted in, so threads never mix. A thread worth
 * keeping can be merged into the main conversation as one quoted record.
 */
import React from 'react';
import { subscribeCurrentSession } from './state.js';

const h = React.createElement;
const STORE_KEY = 'dsc.btw.v1';
let nextId = 1;

const EMPTY = { openFor: null, drafts: {}, items: [], selectedId: null, confirming: null, focusDraft: false };

/**
 * Restore what was asked before: the panel lives in a slot that unmounts when the conversation is
 * replaced, and a reload would otherwise lose every side answer the reader had not merged yet.
 */
function restore() {
  try {
    const raw = window.sessionStorage.getItem(STORE_KEY);
    if (raw === null) return { ...EMPTY };
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed?.items)
      ? parsed.items.filter((item) => typeof item?.id === 'number' && typeof item?.sessionId === 'string')
      : [];
    nextId = items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    return {
      openFor: typeof parsed?.openFor === 'string' ? parsed.openFor : null,
      drafts: typeof parsed?.drafts === 'object' && parsed.drafts !== null ? parsed.drafts : {},
      items,
      selectedId: typeof parsed?.selectedId === 'number' ? parsed.selectedId : null,
      confirming: null,
    };
  } catch {
    return { ...EMPTY };
  }
}

let state = restore();

function persist() {
  try {
    window.sessionStorage.setItem(STORE_KEY, JSON.stringify({
      openFor: state.openFor,
      drafts: state.drafts,
      items: state.items.slice(-10),
      selectedId: state.selectedId,
    }));
  } catch {
    /* storage full or unavailable: the panel still works for this page */
  }
}
const listeners = new Set();
const emit = () => {
  for (const listener of listeners) listener();
};
let persistTimer = null;
const set = (patch) => {
  state = { ...state, ...patch };
  // Writing on every keystroke serialises up to ten answers each time; batch it instead.
  if (persistTimer === null) {
    persistTimer = window.setTimeout(() => {
      persistTimer = null;
      persist();
    }, 250);
  }
  emit();
};

export const useBtw = () => React.useSyncExternalStore(
  (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  () => state,
);

const draftOf = (sessionId) => state.drafts[sessionId] ?? '';
const visibleItems = (sessionId) => state.items.filter((item) => item.sessionId === sessionId);
const update = (id, patch) => set({
  confirming: null,
  items: state.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
});
const drop = (id) => set({
  confirming: null,
  selectedId: state.selectedId === id ? null : state.selectedId,
  items: state.items.filter((item) => item.id !== id),
});

export const openBtw = (sessionId) => set({ openFor: sessionId ?? null, confirming: null, focusDraft: true });
export const closeBtw = () => set({ openFor: null, selecting: null, selectedId: null, confirming: null, focusDraft: false });
export const typeBtw = (sessionId, draft) => set({ drafts: { ...state.drafts, [sessionId]: draft } });

/**
 * Ask, or follow up on the selected thread of this Session.
 *
 * A new question appends a thread; a follow-up re-forks that thread alone, with its earlier turns in
 * the prompt, so two side questions never see each other.
 */
export async function askBtw(ask, sessionId) {
  const question = draftOf(sessionId).trim();
  if (question.length === 0) return;
  const target = visibleItems(sessionId).find((item) => item.id === state.selectedId);
  set({ drafts: { ...state.drafts, [sessionId]: '' }, confirming: null });
  if (target !== undefined) {
    update(target.id, { phase: 'asking', error: null });
    try {
      const result = await ask({ sessionId, question, history: target.turns });
      update(target.id, { phase: 'answered', turns: [...target.turns, { question, answer: result.answer }] });
    } catch (failure) {
      update(target.id, { phase: 'error', error: failure instanceof Error ? failure.message : String(failure) });
    }
    return;
  }
  const id = nextId;
  nextId += 1;
  const kept = [...state.items, { id, sessionId, turns: [{ question, answer: '' }], phase: 'asking', error: null, merged: false }].slice(-10);
  // A fresh ask starts a new thread and clears the selection, so typing again opens another one;
  // follow-ups are opt-in through the card selection.
  set({ openFor: sessionId, items: kept, selectedId: null });
  try {
    if (sessionId === null || sessionId === undefined) throw new Error('no-session');
    const result = await ask({ sessionId, question });
    update(id, { phase: 'answered', turns: [{ question, answer: result.answer }] });
  } catch (failure) {
    update(id, { phase: 'error', error: failure instanceof Error ? failure.message : String(failure) });
  }
}

/** Merge the selected thread into the main conversation; the second press confirms. */
export async function mergeBtw(merge, sessionId) {
  const target = visibleItems(sessionId).find((item) => item.id === state.selectedId);
  if (target === undefined) return;
  if (state.confirming !== target.id) {
    set({ confirming: target.id });
    return;
  }
  set({ confirming: null });
  const turns = target.turns.filter((turn) => turn.answer.length > 0);
  if (turns.length === 0) return;
  try {
    await merge({ sessionId, turns });
    update(target.id, { merged: true });
  } catch (failure) {
    update(target.id, { error: failure instanceof Error ? failure.message : String(failure) });
  }
}

function Thread({ item, selected, confirming, t, onSelect, onDrop }) {
  return h('div', {
    className: selected ? 'dsc-btw-item is-selected' : 'dsc-btw-item',
    'data-btw-merged': String(item.merged === true),
    onClick: onSelect,
    role: 'button',
    tabIndex: 0,
  },
  item.turns.map((turn, index) => h('div', { key: index, className: 'dsc-btw-turn' },
    h('div', { className: 'dsc-btw-q' }, `${index + 1}. ${turn.question}`),
    turn.answer.length > 0 ? h('pre', { className: 'dsc-btw-answer', tabIndex: 0 }, turn.answer) : null,
    index === item.turns.length - 1 && item.phase === 'asking'
      ? h('p', { className: 'dsc-btw-state', role: 'status' }, t('btwAsking'))
      : null)),
  item.error !== null ? h('p', { className: 'dsc-error', role: 'alert' }, item.error) : null,
  item.merged === true ? h('p', { className: 'dsc-btw-state' }, t('btwMerged')) : null,
  h('div', { className: 'dsc-btw-item-foot' },
    h('button', { type: 'button', className: 'dsc-btn', onClick: (event) => { event.stopPropagation(); onDrop(); } }, t('btwDrop'))),
  confirming === true ? h('p', { className: 'dsc-btw-state' }, t('btwMergeConfirm')) : null);
}

export function BtwOverlay({ t, ask, merge, sessionIdOf }) {
  const view = useBtw();
  const [, bump] = React.useState(0);
  React.useEffect(() => subscribeCurrentSession(() => bump((n) => n + 1)), []);
  // Focus the draft only for the opening that the reader asked for. Restoring the panel because the
  // conversation came back must leave the caret wherever the shell put it (usually the composer).
  // Every hook runs before the early return below.
  const draftRef = React.useRef(null);
  const sessionId = sessionIdOf();
  React.useEffect(() => {
    if (view.focusDraft !== true) return;
    // The panel is often not on screen yet in this render: the Session id arrives a moment later, and
    // an early return here would never run again (the deps do not change). Retry instead, and only
    // take the caret while nothing else has claimed it.
    let cancelled = false;
    let tries = 0;
    const attempt = () => {
      if (cancelled === true) return;
      const node = draftRef.current;
      if (node !== null) {
        const active = document.activeElement;
        const free = active === null || active === document.body || active === node
          || (active instanceof HTMLElement && active.matches('[data-composer-input]'));
        if (free === true) node.focus();
        if (document.activeElement === node) {
          set({ focusDraft: false });
          return;
        }
      }
      tries += 1;
      if (tries < 8) window.setTimeout(attempt, 150);
      else set({ focusDraft: false });
    };
    attempt();
    return () => {
      cancelled = true;
    };
  }, [view.focusDraft]);
  if (view.openFor === null || view.openFor === undefined || view.openFor !== sessionId) return null;
  const draft = draftOf(sessionId);
  const items = visibleItems(sessionId);
  const selected = items.find((item) => item.id === view.selectedId);
  const select = (delta) => {
    if (items.length === 0) return;
    const at = items.findIndex((item) => item.id === view.selectedId);
    const next = at < 0 ? (delta > 0 ? 0 : items.length - 1) : (at + delta + items.length) % items.length;
    set({ selectedId: items[next].id, confirming: null });
  };
  return h('div', { className: 'dsc-btw-root', 'data-btw-session': String(view.openFor) },
    h('div', {
      className: 'dsc-btw',
      role: 'dialog',
      'aria-modal': 'false',
      'aria-label': t('btwTitle'),
      onKeyDown: (event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          if (view.selectedId !== null) set({ selectedId: null, confirming: null });
          else closeBtw();
          return;
        }
        if (event.ctrlKey === true && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
          event.preventDefault();
          select(event.key === 'ArrowDown' ? 1 : -1);
          return;
        }
        if (event.ctrlKey === true && (event.key === 'd' || event.key === 'D') && view.selectedId !== null) {
          event.preventDefault();
          drop(view.selectedId);
          return;
        }
        if (event.key === 'm' && event.ctrlKey !== true && view.selectedId !== null) {
          event.preventDefault();
          void mergeBtw(merge, sessionId);
        }
      },
    },
    h('div', { className: 'dsc-btw-head' },
      h('span', { className: 'dsc-btw-title' }, t('btwTitle')),
      h('span', { className: 'dsc-btw-hint' }, t(selected === undefined ? 'btwHint' : 'btwFollowUpHint'))),
    h('textarea', {
      ref: (node) => {
        draftRef.current = node;
        // The panel may appear in a render where the layout effect already ran for a hidden state.
        if (node !== null && state.focusDraft === true) {
          node.focus();
          set({ focusDraft: false });
        }
      },
      className: 'dsc-btw-input',
      rows: 2,
      value: draft,
      placeholder: t(selected === undefined ? 'btwPlaceholder' : 'btwFollowUpPlaceholder'),
      onChange: (event) => typeBtw(sessionId, event.target.value),
      onKeyDown: (event) => {
        if (event.key === 'Enter' && event.ctrlKey !== true && event.shiftKey !== true) {
          event.preventDefault();
          void askBtw(ask, sessionId);
        }
      },
    }),
    h('div', { className: 'dsc-btw-foot' },
      h('button', {
        type: 'button',
        className: 'dsc-btn',
        disabled: draft.trim().length === 0,
        onClick: () => void askBtw(ask, sessionId),
      }, t(selected === undefined ? 'btwAsk' : 'btwFollowUp')),
      h('button', { type: 'button', className: 'dsc-btn', onClick: closeBtw }, t('btwClose'))),
    items.length === 0 ? null : h('div', { className: 'dsc-btw-list' }, items.map((item) => h(Thread, {
      key: item.id,
      item,
      selected: item.id === view.selectedId,
      confirming: view.confirming === item.id,
      t,
      onSelect: () => set({ selectedId: item.id === view.selectedId ? null : item.id, confirming: null }),
      onDrop: () => drop(item.id),
    })))),
  );
}
