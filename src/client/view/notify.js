/**
 * The QQ-style notice stack: one entry for each Session that finished a reply while you were
 * looking elsewhere. Click an entry (or use the shortcut) to jump to it; it disappears then.
 */
import React from 'react';
import { setNoticeSelected, useNoticeMode, useNoticeSelected, useOrderedNotices } from '../state.js';

const h = React.createElement;

const labelOf = (t, phase) => (phase === 'running' ? t('noticeRunning') : phase === 'waiting' ? t('noticeWaiting') : t('noticeDone'));

/** The notice rows themselves; used by the floating stack and the member cover's status half. */
export function NoticeItems({ t, onOpen, onKeyOpen }) {
  const notices = useOrderedNotices();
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
  return notices.map((notice, index) => {
    const phase = notice.phase ?? 'done';
    const done = phase === 'done';
    const unread = done && notice.read !== true;
    return h(
    'div',
    {
      key: notice.sessionId,
      role: 'button',
      tabIndex: 0,
      className: `dsc-notice is-${phase}${selected === notice.sessionId ? ' is-selected' : ''}${done ? (unread ? ' is-unread' : ' is-read') : ''}`,
      title: `${notice.groupName ?? ''} · ${notice.alias ?? ''}`.trim(),
      'data-notice-session': notice.sessionId,
      onClick: () => onOpen?.(notice),
      onKeyDown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          // Keyboard activation is navigation, like Alt+digit: it keeps the notice. Only a click
          // consumes it (the cover passes a consuming onOpen and a non-consuming onKeyOpen).
          (onKeyOpen ?? onOpen)?.(notice);
          return;
        }
        move(event);
      },
    },
    mode === true ? h('span', { className: 'dsc-notice-index', 'aria-hidden': true }, String(index + 1)) : null,
    h(
      'span',
      { className: 'dsc-notice-text' },
      h(
        'span',
        { className: 'dsc-notice-alias' },
        // The background strip carries the state; only "waiting for you" still needs its word.
        `${phase === 'waiting' ? `${t('noticeWaiting')} ` : ''}${notice.alias ?? t('noticeUnknown')}`,
        done ? h('span', { className: 'dsc-notice-read' }, unread ? t('noticeUnread') : t('noticeRead')) : null,
        notice.subagents > 0
          ? h('span', { className: 'dsc-notice-extra' }, `${t('statusSubagent')} ${notice.subagents}`)
          : null,
        notice.jobs > 0
          ? h('span', { className: 'dsc-notice-extra' }, `${t('statusJobs')} ${notice.jobs}`)
          : null,
      ),
      h('span', { className: 'dsc-notice-group' }, notice.groupName ?? ''),
    ),
  );
  });
}
