/**
 * The member list as a cover over the sidebar's browsing region.
 *
 * The shell's `sidebar.workspaces` is a `single` slot whose renderer takes the first registration,
 * and the shipped session browser registers at startup — so a plugin cannot register into it. This
 * panel therefore covers that region instead: its own opaque surface, positioned from the region's
 * own box on every scroll and resize, with a switch back to the shipped session list.
 */
import React from 'react';
import { NS } from '../constants.js';
import { CSS } from '../styles.js';
import { Glyph, Icon, MemberRow } from './parts.js';
import { displayRows, reorderBundle, rowAlias, withBundle, withoutBundle } from '../../../lib/bundle.js';
import { NoticeItems } from './notify.js';
import { Modal } from './dialogs.js';
import { useLongPressDrag } from './drag-order.js';
import {
  focusCtx,
  focusState,
  getCurrentShellSessionId,
  groupOfSession,
  memberStatus,
  newCommandId,
  moveGroup,
  openMember,
  orderedGroups,
  rememberMember,
  getController,
  copySessionId,
  dismissNoticeFor,
  muteNotice,
  latestBoardState,
  memberOfSession,
  setCoverOpen,
  bundlesOf as bundlesNow,
  useUiState,
  setBundles,
  renameMember,
  getGroupChat,
  setFocus,
  stepMember,
  useActiveGroup,
  useController,
  useControllerState,
  useSessionIndex,
  useUnread,
  useNoticeMode,
  useJobCounts,
} from '../state.js';

const h = React.createElement;

/** The sidebar region the shell's session browser occupies (hashed classes keep their readable part). */
const regionElement = () => document.querySelector('[class*="regionArea"]') ?? null;

const PLUGIN_VERSION = typeof __DSH_PLUGIN_VERSION__ === 'undefined' ? 'dev' : __DSH_PLUGIN_VERSION__;

function MemberPanel() {
  const ctx = focusCtx;
  const t = ctx === null || ctx === undefined ? (key) => key : ctx.locale.bind(NS);
  const active = useController();
  const state = useControllerState(active);
  const sessions = useSessionIndex();
  const unread = useUnread();
  useJobCounts(); // background jobs change the status text on the rows
  const noticeMode = useNoticeMode();
  const focus = focusState;
  const [dismissed, setDismissed] = React.useState(false);
  const [box, setBox] = React.useState(null);

  const currentSession = getCurrentShellSessionId();
  const ui = useUiState();
  const bundles = ui.bundles ?? [];
  // Which member is waiting to be paired: the next bundle press completes the pair.
  const [pendingBundle, setPendingBundle] = React.useState(null);
  const [bundleOrder, setBundleOrder] = React.useState(null);
  const activeGroupId = useActiveGroup();
  const owner = groupOfSession(state, currentSession, activeGroupId);
  // The cover stays out of an unrelated Session: the group switch also moves that Session, so the
  // two never disagree for longer than the navigation takes.
  const chosen = owner === null ? undefined : orderedGroups(state).find((candidate) => candidate.id === activeGroupId);
  const group = chosen ?? (owner === null ? null : owner.group);
  const visible = group !== null && dismissed !== true;

  // Long-press a member row and drag it onto another to reorder the group. Bundled rows move as
  // one unit: the group ids are regrouped in the displayed (cycle) order of each bundle.
  const dragStart = useLongPressDrag((from, to) => {
    if (!active || group === null) return;
    const rows = displayRows(group, bundles);
    if (from < 0 || to < 0 || from >= rows.length || to >= rows.length || from === to) return;
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const ids = next.flatMap((row) => [row.member.id, ...(row.partners ?? []).map((partner) => partner.id)]);
    if (ids.length !== group.members.length) return;
    void active.execute({ commandId: newCommandId(), action: 'reorderMembers', groupId: group.id, ids })
      .catch((failure) => active.reportError(failure));
  });

  React.useEffect(() => {
    setDismissed(false);
  }, [currentSession]);

  // Follow the region's box: it moves with the sidebar, the window and its own scroller.
  React.useEffect(() => {
    if (visible !== true) return undefined;
    let frame = 0;
    const place = () => {
      frame = 0;
      const element = regionElement();
      if (element === null) {
        setBox(null);
        return;
      }
      const rect = element.getBoundingClientRect();
      // The whole sidebar column: same x-range as the browsing region, full height — so the panel
      // icons, the new-session button and the settings area are covered too while a member is open.
      setBox({ left: rect.left, top: 0, width: rect.width, height: window.innerHeight });
    };
    const schedule = () => {
      if (frame !== 0) return;
      frame = window.requestAnimationFrame(place);
    };
    place();
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    const observer = typeof MutationObserver === 'function' ? new MutationObserver(schedule) : null;
    observer?.observe(document.body, { childList: true, subtree: true, attributes: true });
    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      observer?.disconnect();
    };
  }, [visible, currentSession]);

  const coverOn = visible === true && box !== null && box.width >= 80;
  React.useEffect(() => {
    setCoverOpen(coverOn);
  }, [coverOn]);
  React.useEffect(() => () => setCoverOpen(false), []);

  if (visible !== true || box === null || box.width < 80) return null;

  const moveMember = async (member, delta) => {
    if (!active) return;
    const index = group.members.findIndex((candidate) => candidate.id === member.id);
    if (index < 0) return;
    try {
      await active.execute({
        commandId: newCommandId(),
        action: 'moveMember',
        groupId: group.id,
        memberId: member.id,
        toIndex: index + delta,
      });
    } catch (failure) {
      active.reportError(failure);
    }
  };

  const moveBundleRow = (index, delta) => {
    setBundleOrder((current) => {
      if (current === null) return current;
      const to = index + delta;
      if (to < 0 || to >= current.ids.length) return current;
      const ids = [...current.ids];
      const [moved] = ids.splice(index, 1);
      ids.splice(to, 0, moved);
      return { ...current, ids };
    });
  };

  const removeMember = async (member) => {
    if (!active) return;
    try {
      await active.execute({ commandId: newCommandId(), action: 'removeMember', groupId: group.id, memberId: member.id });
    } catch (failure) {
      active.reportError(failure);
    }
  };

  return h(
    'div',
    {
      className: 'dsc-member-panel',
      style: { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` },
    },
    h('style', null, CSS),
    h(
      'div',
      { className: 'dsc-mp-head' },
      h(Glyph, { size: 15, active: false }),
      h('span', { className: 'dsc-mp-title', title: group.name }, group.name),
      h(
        'button',
        {
          type: 'button',
          className: 'dsc-mp-order',
          title: t('moveGroupUp'),
          onClick: () => moveGroup(group.id, -1),
        },
        '▲',
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'dsc-mp-order',
          title: t('moveGroupDown'),
          onClick: () => moveGroup(group.id, 1),
        },
        '▼',
      ),
      h(
        'button',
        { type: 'button', className: 'dsc-mp-switch', onClick: () => setDismissed(true), title: t('showSessions') },
        t('showSessions'),
      ),
    ),
    h(
      'div',
      { className: 'dsc-mp-list', 'data-drag-list': '', onPointerDown: dragStart },
      h(MemberRow, {
        key: '__chat__',
        t,
        member: { id: '__chat__', alias: t('groupChat'), title: t('groupChatHint') },
        hint: 'Alt+G',
        active: currentSession === group.chatSessionId,
        onSelect: () => void getGroupChat()?.open(group.id),
        onOpen: () => void getGroupChat()?.open(group.id),
      }),
      displayRows(group, bundles).map((row, index) => {
        const member = row.member;
        const partner = row.partner;
        const partners = row.partners ?? (partner === null ? [] : [partner]);
        const inRow = [member, ...partners];
        const shown = inRow.find((candidate) => candidate.sessionId === currentSession) ?? member;
        return h(MemberRow, {
          key: member.id,
          t,
          member: shown,
          dragIndex: index,
          displayAlias: rowAlias(row),
          bundled: partner !== null,
          pending: pendingBundle === member.id,
          busy: state.busy,
          active: inRow.some((candidate) => candidate.sessionId === currentSession || candidate.id === focus.memberId),
          hint: index < 9 ? `Alt+${index + 1}` : undefined,
          status: { ...memberStatus(shown, sessions), unread: unread[shown.id] === true },
          onSelect: (target) => {
            rememberMember(group.id, target.id);
            openMember(target);
          },
          onOpen: (target) => {
            rememberMember(group.id, target.id);
            openMember(target);
          },
          onMove: (target, delta) => moveMember(target, delta),
          onRename: (target, alias) => renameMember(group.id, target.id, alias),
          onBundle: (target) => {
            if (pendingBundle === null) {
              setPendingBundle(target.id);
              return;
            }
            if (pendingBundle === target.id) {
              setPendingBundle(null);
              return;
            }
            setBundles(withBundle(bundles, group.id, pendingBundle, target.id));
            setPendingBundle(null);
          },
          onUnbundle: partners.length === 0 ? undefined : () => setBundles(withoutBundle(bundles, group.id, member.id)),
          onBundleOrder: partners.length === 0 ? undefined : () => {
            const current = bundles.find((candidate) => candidate?.groupId === group.id
              && Array.isArray(candidate.ids) && candidate.ids.includes(member.id));
            if (current === undefined) return;
            const ids = [...current.ids];
            const at = ids.indexOf(member.id);
            setBundleOrder({ groupId: group.id, ids: at > 0 ? [...ids.slice(at), ...ids.slice(0, at)] : ids });
          },
          // A blank conversation in this member's workspace, added to the group and paired at once.
          // A bundled row carries several Sessions: copy them all, one per line, so every id in the
          // row is obtainable (the single button used to hand out the primary one only).
          onCopyId: () => copySessionId(inRow.map((candidate) => candidate.sessionId).join('\n')),
          onBundleBlank: () => {
            const controller = getController();
            if (controller === null || controller === undefined) return;
            const cwd = sessions?.[member.sessionId]?.cwd;
            void controller.bundleBlank(member.sessionId, typeof cwd === 'string' && cwd.length > 0 ? cwd : undefined).then((answer) => {
              if (typeof answer?.sessionId !== 'string') {
                console.warn('sessionCards: bundle blank failed', answer?.error);
                controller.reportError(new Error(answer?.error ?? t('bundleBlankFailed')));
                return undefined;
              }
              return controller.execute({
                commandId: newCommandId(),
                action: 'addMember',
                groupId: group.id,
                member: { sessionId: answer.sessionId, alias: `${member.alias} 空白` },
              }).then((snapshot) => {
                // The command hands back the committed snapshot, so the new member is known at once:
                // guessing with a timer left the blank Session standing as its own row.
                const fresh = (snapshot?.groups ?? []).find((entry) => entry.id === group.id);
                const added = (fresh?.members ?? []).find((entry) => entry.sessionId === answer.sessionId);
                if (added !== undefined) {
                  setBundles(withBundle(bundlesNow(), group.id, member.id, added.id));
                } else {
                  controller.reportError(new Error(t('bundleBlankFailed')));
                }
              }).catch((failure) => {
                controller.reportError(failure);
              });
            }).catch((failure) => {
              controller.reportError(failure);
            });
          },
          canUp: index > 0,
          canDown: index < displayRows(group, bundles).length - 1,
          onRemove: (target) => removeMember(target),
        });
      }),
    ),
    // The status half: finished / thinking conversations, below the member list, separated by a line.
    h(
      'div',
      { className: 'dsc-mp-notices' },
      h(
        'div',
        { className: 'dsc-mp-notices-title' },
        h('span', null, t('noticeLabel')),
        h('span', { className: 'dsc-mp-notices-hint' }, noticeMode === true ? t('noticeModeHint') : t('noticeJumpHint')),
      ),
      h(NoticeItems, {
        t,
        onOpen: (notice) => {
          const found = memberOfSession(state, notice?.sessionId);
          if (found !== null && found !== undefined) openMember(found.member);
          // A click on the notice is the reader acting on it: it ends. Alt+I / Alt+digit keeps it
          // (that jump is just navigation), and switching in by any other route keeps it too.
          if (typeof notice?.sessionId === 'string') {
            dismissNoticeFor(notice.sessionId);
            muteNotice(notice.sessionId, notice.phase ?? 'running');
          }
        },
      }),
    ),
    bundleOrder === null ? null : h(
      Modal,
      {
        title: t('bundleOrder'),
        onClose: () => setBundleOrder(null),
        onSubmit: () => {
          // A bundle is a cycle: rotate the edited list so the row's primary member (the first in
          // group order) comes first, which keeps the row alias and the Alt+arrow cycle in step.
          const edited = bundleOrder.ids;
          const primaryId = group.members.find((candidate) => edited.includes(candidate.id))?.id;
          const at = primaryId === undefined ? -1 : edited.indexOf(primaryId);
          const ids = at > 0 ? [...edited.slice(at), ...edited.slice(0, at)] : edited;
          setBundles(reorderBundle(bundlesNow(), bundleOrder.groupId, ids));
          setBundleOrder(null);
        },
        submitLabel: { cancel: t('cancel'), submit: t('save'), busy: t('busy') },
        busy: state.busy,
        error: null,
      },
      h(
        'div',
        { className: 'dsc-bundle-order' },
        bundleOrder.ids.map((id, index) => {
          const target = group.members.find((candidate) => candidate.id === id);
          return h(
            'div',
            { className: 'dsc-bundle-row', key: id },
            h('span', { className: 'dsc-bundle-name' }, target?.alias ?? id),
            h('button', {
              type: 'button',
              className: 'dsc-icon-btn',
              title: t('moveUp'),
              disabled: index === 0,
              onClick: () => moveBundleRow(index, -1),
            }, h(Icon, { name: 'up', size: 12 })),
            h('button', {
              type: 'button',
              className: 'dsc-icon-btn',
              title: t('moveDown'),
              disabled: index === bundleOrder.ids.length - 1,
              onClick: () => moveBundleRow(index, 1),
            }, h(Icon, { name: 'down', size: 12 })),
          );
        }),
      ),
    ),
    state.error
      ? h('div', { className: 'dsc-mp-error', role: 'alert' }, state.error)
      : null,
    h(
      'div',
      { className: 'dsc-mp-foot' },
      h('span', { className: 'dsc-side-hint' }, t('focusHint')),
      // Which build this page is running: the answer to "did the refresh load the new client?".
      h('span', { className: 'dsc-mp-version', title: PLUGIN_VERSION }, `v${PLUGIN_VERSION}`),
      h(
        'button',
        { type: 'button', className: 'dsc-mp-nav', onClick: () => stepMember(1), title: t('nextMember') },
        h(Icon, { name: 'down', size: 12 }),
      ),
    ),
  );
}

export { MemberPanel };
