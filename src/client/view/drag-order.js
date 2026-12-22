/**
 * Long-press drag reordering for member rows.
 *
 * A plain drag would fight the click that opens a row and the list's own scrolling, so the row only
 * starts moving after a short hold: press for 350 ms, then move over another row to drop it there.
 * The gesture is delegated from a container (`onPointerDown` + `data-drag-list`); rows carry
 * `data-drag-row` (their index). Class names are toggled directly so dragging never re-renders.
 */
import React from 'react';

const HOLD_MS = 350;
const SLOP = 8;

export function useLongPressDrag(onReorder) {
  const latest = React.useRef(onReorder);
  latest.current = onReorder;
  const current = React.useRef(null);
  const stop = React.useCallback((apply) => {
    const state = current.current;
    if (state === null) return;
    current.current = null;
    window.clearTimeout(state.timer);
    window.removeEventListener('pointermove', state.move, true);
    window.removeEventListener('pointerup', state.up, true);
    window.removeEventListener('pointercancel', state.cancel, true);
    state.row.classList.remove('is-dragging');
    state.overRow?.classList.remove('is-drop-target');
    if (state.active === true) {
      // A long press that turns into a drag must not also count as a row click.
      window.addEventListener('click', state.suppress, true);
      window.setTimeout(() => window.removeEventListener('click', state.suppress, true), 0);
      if (apply === true && state.overIndex !== state.startIndex) {
        latest.current?.(state.startIndex, state.overIndex);
      }
    }
  }, []);
  React.useEffect(() => () => stop(false), [stop]);
  return React.useCallback((event) => {
    if (current.current !== null) return;
    if (typeof event.button === 'number' && event.button !== 0) return;
    const target = event.target;
    if (target?.closest?.('.dsc-row-actions, input, textarea, select') !== null) return;
    const row = target?.closest?.('[data-drag-row]');
    if (row === null || row === undefined) return;
    const list = row.closest('[data-drag-list]');
    if (list === null) return;
    const startIndex = Number(row.getAttribute('data-drag-row'));
    if (Number.isNaN(startIndex) !== false) return;
    const state = {
      row,
      list,
      startIndex,
      overIndex: startIndex,
      overRow: null,
      startX: event.clientX ?? 0,
      startY: event.clientY ?? 0,
      active: false,
      timer: 0,
      suppress: (clickEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
      },
    };
    state.move = (moveEvent) => {
      if (state.active !== true) {
        if (Math.abs((moveEvent.clientX ?? 0) - state.startX) > SLOP
          || Math.abs((moveEvent.clientY ?? 0) - state.startY) > SLOP) {
          stop(false);
        }
        return;
      }
      moveEvent.preventDefault();
      for (const candidate of list.querySelectorAll('[data-drag-row]')) {
        const box = candidate.getBoundingClientRect();
        if (moveEvent.clientY < box.top || moveEvent.clientY > box.bottom) continue;
        state.overIndex = Number(candidate.getAttribute('data-drag-row'));
        if (state.overRow !== candidate) {
          state.overRow?.classList.remove('is-drop-target');
          state.overRow = candidate;
          if (candidate !== row) candidate.classList.add('is-drop-target');
        }
        break;
      }
    };
    state.up = () => stop(true);
    state.cancel = () => stop(false);
    window.addEventListener('pointermove', state.move, true);
    window.addEventListener('pointerup', state.up, true);
    window.addEventListener('pointercancel', state.cancel, true);
    state.timer = window.setTimeout(() => {
      state.active = true;
      row.classList.add('is-dragging');
    }, HOLD_MS);
    current.current = state;
  }, [stop]);
}
