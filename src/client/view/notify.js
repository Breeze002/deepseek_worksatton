/**
 * The QQ-style notice stack: one entry for each Session that finished a reply while you were
 * looking elsewhere. Click an entry (or use the shortcut) to jump to it; it disappears then.
 */
import React from 'react';
import { createPortal } from 'react-dom';
import { setNoticeSelected, useCoverOpen, useNoticeMode, useNoticeSelected, useNotifications } from '../state.js';
import { attentionOrder } from '../../../lib/notify.js';

const h = React.createElement;

const labelOf = (t, phase) => (phase === 'running' ? t('noticeRunning') : phase === 'waiting' ? t('noticeWaiting') : t('noticeDone'));

/** The notice rows themselves; used by the floating stack and the member cover's status half. */
export function NoticeItems({ t, onOpen }) {
  const notices = attentionOrder(useNotifications());
  const mode = useNoticeMode();
  const selected = useNoticeSelected();
  // Left/Right (and Up/Down) walk the entries; Enter or Space opens the focused one. A row is a div
  // with role=button because it also holds a close button, and a button may not nest inside another.
  const move = (event) => {
    const key = event.key;
    if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'ArrowUp' && key !== 'ArrowDown') return;
    const row = event.currentTarget.closest?.('.dsc-notice') ?? event.currentTarget;
    const parent = row?.parentElement ?? null;
    const rows = parent === null ? [] : [...parent.querySelectorAll('.dsc-notice')];
    if (rows.length === 0) return;
    const from = rows.indexOf(document.activeElement?.closest?.('.dsc-notice') ?? document.activeElement);
    const step = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
    const next = rows[(from + step + rows.length) % rows.length] ?? rows[0];
    event.preventDefault();
    event.stopPropagation();
    next?.focus();
    if (next !== null && next !== undefined) setNoticeSelected(next.getAttribute('data-notice-session'));
  };
  return notices.map((notice, index) => h(
    'div',
    {
      key: notice.sessionId,
      role: 'button',
      tabIndex: 0,
      className: `dsc-notice is-${notice.phase ?? 'done'}${selected === notice.sessionId ? ' is-selected' : ''}`,
      title: `${notice.groupName ?? ''} · ${notice.alias ?? ''}`.trim(),
      'data-notice-session': notice.sessionId,
      onClick: () => onOpen?.(notice),
      onKeyDown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          onOpen?.(notice);
          return;
        }
        move(event);
      },
    },
    mode === true ? h('span', { className: 'dsc-notice-index', 'aria-hidden': true }, String(index + 1)) : null,
    h('span', { className: 'dsc-notice-dot', 'aria-hidden': true }),
    h(
      'span',
      { className: 'dsc-notice-text' },
      h('span', { className: 'dsc-notice-alias' }, `${labelOf(t, notice.phase)} ${notice.alias ?? t('noticeUnknown')}`),
      h('span', { className: 'dsc-notice-group' }, notice.groupName ?? ''),
    ),
  ));
}

/** Bottom-left stack of notices. Hidden while the member cover shows them in its status half. */
export function NoticeStack({ t, onOpen }) {
  const notices = useNotifications();
  const cover = useCoverOpen();
  if (cover === true) return null;
  const tree = h(
    'div',
    {
      className: 'dsc-notice-stack',
      role: 'status',
      'aria-live': 'polite',
      'aria-label': t('noticeLabel'),
      'data-dsh-notices': String(notices.length),
    },
    h(NoticeItems, { t, onOpen }),
  );
  if (typeof document === 'undefined' || document.body === null || document.body === undefined) return tree;
  return createPortal(tree, document.body);
}
