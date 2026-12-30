import React from 'react';
/**
 * Client half of the session card board.
 *
 * Layout: `sidebar.panellist` holds the left-sidebar entry and the keyed `main` slot holds the
 * matching full-width panel — both use PANEL_ID, which is how a sidebar entry selects its
 * central panel. While a panel is active the Conversation yields to it; selecting any Session
 * (or `ctx.layout.selectPanel(null)`) switches back.
 *
 * Data: the board is a Host-owned snapshot stream. The panel registers immediately and works
 * without the Host half, so a Remote failure shows a message instead of removing the entry.
 * This half owns the Remote namespace: it mounts its own contribution (the same descriptors the
 * Host advertises) with `ctx.remote.$mount` before injecting `remote.sessionCards`.
 *
 * M2 scope: groups and members. Task dispatch and per-card execution state arrive in M3.
 */
import { remoteInfo } from '../../lib/rpc.js';

const h = React.createElement;


const zh = {
  createAndJoin: '创建并加入',
  creating: '创建中…',
  focusHint: 'Alt+数字 切成员 · Alt+G 群聊 · Alt+↑↓ 上/下一个 · Alt+0 回看板',
  focusOn: '群视图',
  newBlank: '新建空白会话',
  newSessionHint: '选一个工作区，并为新会话起个名字',
  newSessionTitle: '新建成员会话',
  noMembers: '还没有成员',
  noteTitle: '记事板',
  noteAddImage: '添加图片',
  notePasteImage: '粘贴图片',
  notePasteUnsupported: '当前浏览器不支持读取剪贴板',
  noteNoImageInClipboard: '剪贴板里没有图片',
  noteRemoveImage: '删除图片',
  notePlaceholder: '记点什么… 可直接粘贴或拖入图片',
  noteLoading: '加载中…',
  noteSaving: '保存中…',
  noteSaved: '已保存',
  noteSaveFailed: '保存失败',
  noteLoadFailed: '加载记事板失败',
  noteImageTooBig: '图片太大了，换一张小一点的',
  noteImageLimit: '一个记事板最多 12 张图片',
  noteImageFailed: '图片读不出来',
  noWorkspace: '没有可用工作区',
  pickWorkspace: '选择工作区',
  unnamed: '未命名',
  btwDrop: '清掉这条',
  btwTitle: '顺便一问（旁路，不打扰主会话）',
  btwHint: '快捷键打开 · Enter 提问 · Esc 关闭',
  btwPlaceholder: '想问什么？它会继承当前上下文作答，但不会写进主会话',
  btwAsking: '在主会话旁边思考中…',
  btwAsk: '提问',
  btwFollowUp: '追问',
  btwFollowUpHint: 'Ctrl+↑↓ 选卡片 · Enter 追问 · m 合入主会话 · Ctrl+D 删除 · Esc 退出',
  btwFollowUpPlaceholder: '追问这条旁路…',
  btwMerged: '已合入主会话',
  btwMergeConfirm: '再按一次 m 确认合入主会话',
  btwClose: '关闭',
  rename: '重命名',
  bundle: '捆绑两个人',
  bundleOrder: '调整捆绑顺序',
  save: '保存',
  bundleBlank: '捆绑一个空白对话',
  bundleBlankFailed: '新建空白对话失败，请重试',
  copySessionId: '复制会话 ID',
  copied: '已复制',
  noticeLabel: '已完成的消息',
  noticeDone: '已完成',
  noticeUnread: '未读',
  noticeRead: '已读',
  noticeRunning: '思考中',
  noticeWaiting: '等你回复',
  noticeUnknown: '会话',
  noticeJumpHint: 'Alt+I 进入 · ←/→ 切换 · 回车跳转',
  noticeModeHint: '按 Alt+数字选择消息',
  bundlePickCancel: '取消捆绑',
  unbundle: '解绑',
  renamePrompt: '给这个成员起个新名字',
  moveGroupUp: '上移这个群',
  moveGroupDown: '下移这个群',
  groupSwitchHint: 'Ctrl+Shift+数字 切换群组',
  title: '会话卡片',
  create: '新建群组',
  empty: '还没有群组',
  emptyHint: '点右上角「新建群组」，选择已有会话作为成员。',
  waiting: '正在连接 Host 服务…',
  unavailable: 'Host 服务不可用',
  reconnect: '重试',
  addMember: '添加成员',
  archive: '归档',
  archiveNote: '归档后卡片从看板移走，成员会话本身不受影响。',
  remove: '移出',
  moveUp: '上移',
  moveDown: '下移',
  removeNote: '把该成员移出群组，不会影响它的会话。',
  openSession: '打开会话',
  cardNoTask: '未派活',
  idle: '空闲',
  statusRunning: '运行中',
  statusWaiting: '等你处理',
  statusDone: '已完成',
  statusUnread: '新',
  statusSubagent: '子agent',
  statusJobs: '后台任务',
  showSessions: '显示会话',
  groupChat: '群聊',
  groupChatHint: '群聊（普通会话界面，用 @成员 找人回答）',
  groupChatReady: '群聊已就绪 —— 输入 @成员名 提问，成员的回答会出现在这里。',
  send: '发送',
  nextMember: '下一个成员',
  members: '成员',
  groups: '群组',
  name: '群组名称',
  namePlaceholder: '例如：TPU 算子排查',
  goal: '目标（可选）',
  goalPlaceholder: '这个群要解决什么',
  pickSessions: '选择会话',
  pickHint: '至少选一个。别名是它在看板上显示的名字。',
  alias: '别名',
  aliasPlaceholder: '留空则用会话标题',
  selected: '已选',
  cancel: '取消',
  confirmCreate: '创建群组',
  confirmAdd: '加入群组',
  noSessions: '没有可选的会话',
  busy: '正在保存…',
  needName: '请填写群组名称',
  needMember: '请至少选择一个会话',
};
const en = {
  createAndJoin: 'Create and join',
  creating: 'Creating…',
  focusHint: 'Alt+digit switches member · Alt+G group chat · Alt+↑↓ step · Alt+0 back to the board',
  focusOn: 'Group view',
  newBlank: 'New blank session',
  newSessionHint: 'Pick a workspace and name the new session',
  newSessionTitle: 'New member session',
  noMembers: 'No members yet',
  noteTitle: 'Notepad',
  noteAddImage: 'Add image',
  notePasteImage: 'Paste image',
  notePasteUnsupported: 'This browser cannot read the clipboard',
  noteNoImageInClipboard: 'No image in the clipboard',
  noteRemoveImage: 'Remove image',
  notePlaceholder: 'Write something… paste or drop an image',
  noteLoading: 'Loading…',
  noteSaving: 'Saving…',
  noteSaved: 'Saved',
  noteSaveFailed: 'Save failed',
  noteLoadFailed: 'Could not load the notepad',
  noteImageTooBig: 'That image is too large',
  noteImageLimit: 'At most 12 images per notepad',
  noteImageFailed: 'Could not read that image',
  noWorkspace: 'No workspace available',
  pickWorkspace: 'Pick a workspace',
  unnamed: 'Untitled',
  btwDrop: 'Discard',
  btwTitle: 'By the way (side question)',
  btwHint: 'Opened by shortcut · Enter asks · Esc closes',
  btwPlaceholder: 'What do you want to ask? It inherits this context and never writes into the session',
  btwAsking: 'Thinking beside the session…',
  btwAsk: 'Ask',
  btwFollowUp: 'Follow up',
  btwFollowUpHint: 'Ctrl+↑↓ selects · Enter follows up · m merges · Ctrl+D removes · Esc leaves',
  btwFollowUpPlaceholder: 'Follow up on this thread…',
  btwMerged: 'Merged into the conversation',
  btwMergeConfirm: 'Press m again to merge',
  btwClose: 'Close',
  rename: 'Rename',
  bundle: 'Bundle two members',
  bundleOrder: 'Bundle order',
  save: 'Save',
  bundleBlank: 'Bundle a blank conversation',
  bundleBlankFailed: 'Could not create the blank conversation; try again',
  copySessionId: 'Copy Session ID',
  copied: 'Copied',
  noticeLabel: 'Finished conversations',
  noticeDone: 'Finished',
  noticeUnread: 'Unread',
  noticeRead: 'Read',
  noticeRunning: 'Thinking',
  noticeWaiting: 'Waiting for you',
  noticeUnknown: 'Session',
  noticeJumpHint: 'Alt+I to enter · ←/→ to move · Enter to open',
  noticeModeHint: 'Alt+digit to pick a message · Alt+↑↓ switches directly · Enter opens',
  bundlePickCancel: 'Cancel bundling',
  unbundle: 'Unbundle',
  renamePrompt: 'New name for this member',
  moveGroupUp: 'Move this group up',
  moveGroupDown: 'Move this group down',
  groupSwitchHint: 'Ctrl+Shift+digit switches group',
  title: 'Session cards',
  create: 'New group',
  empty: 'No groups yet',
  emptyHint: 'Choose New group and pick existing sessions as members.',
  waiting: 'Connecting to the Host service…',
  unavailable: 'Host service unavailable',
  reconnect: 'Retry',
  addMember: 'Add member',
  archive: 'Archive',
  archiveNote: 'Archiving removes the cards from this board. Member sessions are unaffected.',
  remove: 'Remove',
  moveUp: 'Move up',
  moveDown: 'Move down',
  removeNote: 'Removes this member from the group; its session is unaffected.',
  openSession: 'Open session',
  cardNoTask: 'No task yet',
  idle: 'Idle',
  statusRunning: 'Running',
  statusWaiting: 'Needs you',
  statusDone: 'Done',
  statusUnread: 'new',
  statusSubagent: 'Subagents',
  statusJobs: 'Jobs',
  showSessions: 'Sessions',
  groupChat: 'Group chat',
  groupChatHint: 'Group chat — a normal conversation; mention @name to ask someone',
  groupChatReady: 'Group chat ready — type @name to ask a member; their answer appears here.',
  send: 'Send',
  nextMember: 'Next member',
  members: 'Members',
  groups: 'Groups',
  name: 'Group name',
  namePlaceholder: 'For example: TPU kernel triage',
  goal: 'Goal (optional)',
  goalPlaceholder: 'What this group has to settle',
  pickSessions: 'Pick sessions',
  pickHint: 'Pick at least one. The alias is the name shown on the card.',
  alias: 'Alias',
  aliasPlaceholder: 'Defaults to the session title',
  selected: 'Selected',
  cancel: 'Cancel',
  confirmCreate: 'Create group',
  confirmAdd: 'Add to group',
  noSessions: 'No selectable sessions',
  busy: 'Saving…',
  needName: 'Enter a group name',
  needMember: 'Pick at least one session',
};


import { CARD_CSS, NOTE_CSS, NOTICE_CSS } from './styles.js';
import { NS, PANEL_ID } from './constants.js';
import { Board } from './view/board.js';
import { SidebarEntry } from './view/entry.js';
import { ReadingAnchor, SessionRowAlias } from './view/status.js';
import { PanelBoundary, createPublisher, setReportDiagnostic } from './diagnostics.js';
// Re-exported so a test binds to the marker slot instead of hard-coding a second copy of the name;
// the previous copy (`contextMenu.content`) is exactly what made this invisible.
export { MARKER_SLOT } from './diagnostics.js';
import { activeGroupHasSession, requestNoteFocus, Controller, currentSessionIdOf, describeFollow, rememberMember, memberStatus, sessionStatusOf, noticeFor, orderedNotices, setNoticeMode, setNoticeSelected, noticeMuted, unmuteNotice, markNoticeRead, setRunSource, setJobCounts, jobCountOf, activeSubagentCount, pushNotice, dismissNoticeFor, nextNoticeOf, followProbe, newCommandId, setController, getController, groupOfSession, latestBoardState, memberOfSession, setGroupChat, setSessionIndex, adoptGroupOfSession, adoptUiState, setActiveGroup, setFocus, setFocusCtx, setNavActions, pushSessionHistory, getCurrentShellSessionId, setCurrentShellSessionId, subscribeCurrentSession, runtimeListeners } from './state.js';
import { createKeyboardLayer } from './keyboard.js';
import { NoteTab } from './view/note-panel.js';
import { installSidebarWheel } from './sidebar-wheel.js';
import { BtwOverlay } from './btw.js';
import { createReadingMemory } from './reading.js';
import { createGroupChat } from './chat.js';
import { createFocusKeeper, pullFocusToComposer } from './focus-left.js';
import { createMemberMentionSource } from './mention.js';
import { bundlesOf, setBundles } from './state.js';
import { membershipTransfer } from '../../lib/clear.js';
import { replaceInBundle } from '../../lib/bundle.js';

export const inject = ['slots', 'locale', 'remote'];

export async function apply(ctx) {
  // The Client owns the namespace: mount this package's own contribution before using it.
  const release = await ctx.remote.$mount(remoteInfo);
  ctx.effect(() => release, 'session-cards: Remote methods');

  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-cards: dictionaries');
  ctx.effect(() => {
    const style = document.createElement('style');
    style.textContent = CARD_CSS;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'session-cards: card styles');
  ctx.effect(() => {
    const style = document.createElement('style');
    style.textContent = NOTICE_CSS;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'session-cards: notice styles');
  ctx.effect(() => {
    const style = document.createElement('style');
    style.textContent = NOTE_CSS;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'session-cards: notepad styles');

  const t = ctx.locale.bind(NS);

  ctx.effect(() => installSidebarWheel(), 'session-cards: sidebar wheel');

  // Register the surfaces first: a Remote failure must not remove the sidebar entry.
  ctx.slots.inject('main', () =>
    ctx.slots.register(
      { name: 'main', key: PANEL_ID, locale: NS },
      (slotProps) => h(PanelBoundary, null, h(Board, { ctx, slotProps })),
    ),
  );

  // The side question renders from a slot that exists whenever a conversation is open — the `main`
  // surface only mounts while the board is shown, which is exactly when it is not needed.
  ctx.slots.inject('conversation.input.overlay', () =>
    ctx.slots.register(
      { name: 'conversation.input.overlay', id: `${PANEL_ID}-btw`, locale: NS },
      () => h(BtwOverlay, {
        t,
        ask: (request) => getController().btw(request),
        merge: (request) => getController().btwMerge(request),
        sessionIdOf: () => getCurrentShellSessionId(),
      }),
    ),
  );

  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      { name: 'sidebar.panellist', id: PANEL_ID, order: 11, locale: NS, label: () => t('title') },
      SidebarEntry,
    ),
  );

  // The per-conversation notepad: a tab type in the shell's right sidebar, opened with Alt+O.
  const NOTE_TAB_ID = `${PANEL_ID}-note`;
  const NOTE_TAB_KIND = 'sessionNote';
  ctx.slots.inject('sidebar.right.pane.tab', () =>
    ctx.slots.register(
      { name: 'sidebar.right.pane.tab', key: NOTE_TAB_ID, locale: NS },
      NoteTab,
    ),
  );
  ctx.slots.inject('sidebar.right.pane.tab.title', () =>
    ctx.slots.register(
      { name: 'sidebar.right.pane.tab.title', key: NOTE_TAB_ID, locale: NS },
      () => h('span', null, t('noteTitle')),
    ),
  );
  ctx.inject(['sidebarRight', 'sidebarRightTabs'], (noteCtx) => {
    const tabs = noteCtx.get('sidebarRightTabs');
    if (tabs?.register === undefined) return undefined;
    return tabs.register({
      id: NOTE_TAB_ID,
      kind: NOTE_TAB_KIND,
      priority: 'builtin',
      title: () => t('noteTitle'),
    });
  });

  // Finished-conversation notices: bottom-left, over whatever panel is showing. The opener lives
  // inside the wiring try-block below, so the slot calls it through this stable forwarding cell.
  // Readiness marker: an inert keyed contribution nobody dispatches, so it renders nothing while
  // Client inspection can still report what this half reached — including optional wiring errors.
  const publish = createPublisher(ctx);
  setReportDiagnostic(publish);

  try {
  setFocusCtx(ctx);

  // The shell's session nodes are the source for member status and for "which Session is shown".
  // Seeded here rather than inside an effect so the first render of any surface already has it.
  // `let`, and re-read below: a one-shot `ctx.get` at apply time is often too early — the service may
  // not exist yet, and the list then stays undefined forever, which silently pinned every member to
  // "idle" no matter what they were doing.
  let sessionList = ctx.get('sessions')?.list;
  let lastSnapshot;
  // A read-only handle for live probes: the member status can only be judged by comparing the
  // Session data against what the panel renders, and a probe has no other way in.
  try {
    window.__sessionCards = {
      groups: () => latestBoardState?.data?.groups ?? [],
      sessionIndex: () => sessionList?.getSnapshot()?.byId ?? {},
      currentSessionId: () => getCurrentShellSessionId(),
      openSession: (sessionId) => ctx.get('uiWorkspace')?.openSession(sessionId),
      panels: () => [...document.querySelectorAll('.dsc-row')].map((row) => row.textContent),
    };
  } catch {
    /* a host without a window is fine */
  }

  // The status each member had on the previous look, so only real transitions make news.
  const lastStatusKind = new Map();
  /**
   * Which source started the current run of a Session. Scheduled deliveries carry
   * `source.kind === 'schedule'` on their user message (or on the drain of the inbox that queued
   * it), and a run started by one must stay quiet: the reader did not start it and has nothing to
   * answer. The trigger event can land a moment after the run's status flips, so the first read
   * also watches the Session's event window for it; until it is known the run is pending and says
   * nothing.
   */
  const runSource = new Map(); // sessionId -> 'pending' | 'user' | 'schedule'
  const pendingDone = new Map(); // sessionId -> notice payload awaiting the source read
  const runStartedAt = new Map(); // sessionId -> epoch ms of the running transition
  const runWatchers = new Map(); // sessionId -> { stop }
  let latestTrace = null; // { byId, visible } of the last trace, for the async re-run
  const retrace = () => {
    if (latestTrace === null) return;
    traceFinished(latestTrace.byId, latestTrace.visible);
  };
  /**
   * The source a trigger event implies, or null for events that start no turn. A run also records
   * injected context messages (`time-context`, `agent-instructions`, …) as `user/message`; those
   * follow the real trigger in the stream and must not be mistaken for the run's source.
   */
  const triggerKindOf = (event) => {
    if (event?.type === 'agent/inbox/spliced') {
      const inserted = Array.isArray(event.data?.inserted) ? event.data.inserted : [];
      const kinds = inserted.map((item) => item?.source?.kind).filter((kind) => typeof kind === 'string');
      if (kinds.includes('schedule')) return 'schedule';
      if (kinds.includes('user')) return 'user';
      return null;
    }
    if (event?.type === 'user/message') {
      const kind = event.data?.source?.kind;
      if (kind === 'schedule') return 'schedule';
      if (kind === 'user') return 'user';
      return null;
    }
    return null;
  };
  const latestTrigger = (entries) => {
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const event = entries[index]?.event;
      const kind = triggerKindOf(event);
      if (kind !== null) return { kind, seq: event.seq ?? null, time: typeof event.time === 'number' ? event.time : 0 };
    }
    return null;
  };
  const settleRunSource = (sessionId, kind) => {
    runSource.set(sessionId, kind);
    setRunSource(sessionId, kind);
    retrace();
  };
  const stopWatcher = (sessionId) => {
    const watcher = runWatchers.get(sessionId);
    if (watcher === undefined) return;
    runWatchers.delete(sessionId);
    try { watcher.stop(); } catch { /* already stopped */ }
  };
  /** Resolve the source of the current run; returns the known source or 'pending'. */
  const checkRunSource = (sessionId) => {
    const known = runSource.get(sessionId);
    if (known === 'user' || known === 'schedule') return known;
    if (runWatchers.has(sessionId)) return 'pending';
    const sessions = ctx.get('sessions');
    if (sessions?.retain === undefined) {
      runSource.set(sessionId, 'user');
      setRunSource(sessionId, 'user');
      return 'user';
    }
    const startedAt = runStartedAt.get(sessionId) ?? Date.now();
    let reference = null;
    let unsubscribe = null;
    let timer = 0;
    const watcher = {
      stop: () => {
        if (timer !== 0) window.clearTimeout(timer);
        try { unsubscribe?.(); } catch { /* ignore */ }
        try { reference?.release?.(); } catch { /* ignore */ }
      },
    };
    runWatchers.set(sessionId, watcher);
    runSource.set(sessionId, 'pending');
    setRunSource(sessionId, 'pending');
    const finish = (kind) => {
      if (runWatchers.get(sessionId) !== watcher) return;
      stopWatcher(sessionId);
      settleRunSource(sessionId, kind);
    };
    void (async () => {
      try {
        reference = sessions.retain(sessionId, { source: 'gateway' });
        await reference.ready;
        const source = reference.binding?.eventSource;
        const scan = () => latestTrigger(source?.getSnapshot()?.entries ?? []);
        const first = scan();
        // A recent trigger belongs to this run; an older one is an earlier turn's and proves nothing.
        if (first !== null && first.time >= startedAt - 20000) {
          finish(first.kind);
          return;
        }
        const baselineSeq = first?.seq ?? null;
        unsubscribe = source?.subscribe(() => {
          const now = scan();
          if (now === null) return;
          if (now.seq !== baselineSeq || now.time >= startedAt - 20000) finish(now.kind);
        });
        // It normally lands within a second or two; if it never does, fall back to a plain run so
        // a manual run is not hidden forever.
        timer = window.setTimeout(() => finish('user'), 8000);
      } catch {
        finish('user');
      }
    })();
    return 'pending';
  };
  /**
   * Mirror every member's state into the bottom-left notices.
   *
   * A conversation that is thinking shows at once and stays; when it finishes, its entry turns
   * `done`; opening that conversation removes it. Members already finished when the page opened
   * are recorded silently, so a reload does not flood the corner.
   */
  const traceFinished = (byId, visible) => {
    const groups = latestBoardState?.data?.groups ?? [];
    for (const group of groups) {
      if (group.archived === true) continue;
      for (const member of group.members ?? []) {
        // The list snapshot has neither `completed` nor `pendingInteraction`; the shell's status
        // store does, and without it a finished reply looked idle and the notice vanished.
        const status = sessionStatusOf(member.sessionId);
        const raw = byId?.[member.sessionId];
        const view = status === null || raw === undefined
          ? byId
          : {
            ...byId,
            [member.sessionId]: {
              ...raw,
              running: status.running === true,
              pendingInteraction: status.pendingInteraction ?? null,
              completed: status.completionUnread === true,
            },
          };
        const statusOfMember = memberStatus(member, view);
        const rawKind = statusOfMember.kind;
        const previous = lastStatusKind.get(member.id);
        // The shell sets completionUnread only for sessions you are NOT looking at (`isMain`
        // suppresses it). A run that ends in the conversation on screen is still finished: treat the
        // past-running, now-idle transition as done so it shows the same status in the notice half.
        const kind = rawKind === 'idle' && previous === 'running' && raw !== undefined ? 'done' : rawKind;
        lastStatusKind.set(member.id, kind);
        const base = {
          sessionId: member.sessionId,
          memberId: member.id,
          alias: member.alias,
          groupId: group.id,
          groupName: group.name,
          subagents: statusOfMember.subagents ?? activeSubagentCount(member, view),
          jobs: statusOfMember.jobs ?? jobCountOf(member.sessionId),
        };
        const existing = noticeFor(member.sessionId);
        // A finished notice whose conversation is now on screen is read from here on.
        if (member.sessionId === visible) markNoticeRead(member.sessionId);
        if (kind === 'running') {
          // A new run is the reader replying: the finished notice gives way to a thinking one. The
          // conversation on screen counts too — its notice shows while it is thinking. A clicked-away
          // notice stays away until the phase changes. A run started by a scheduled delivery says
          // nothing at all.
          if (previous !== 'running') {
            pendingDone.delete(member.sessionId);
            stopWatcher(member.sessionId);
            runSource.delete(member.sessionId);
            setRunSource(member.sessionId, undefined);
            runStartedAt.set(member.sessionId, Date.now());
          }
          const resolved = checkRunSource(member.sessionId);
          if (resolved !== 'user') continue;
          if (existing !== null && existing.phase !== 'running') dismissNoticeFor(member.sessionId);
          if (noticeMuted(member.sessionId, 'running') !== true) pushNotice({ ...base, phase: 'running' });
        } else if (kind === 'waiting') {
          const resolved = checkRunSource(member.sessionId);
          if (resolved !== 'user') continue;
          if (noticeMuted(member.sessionId, 'waiting') !== true) pushNotice({ ...base, phase: 'waiting' });
        } else if (kind === 'done') {
          const shouldPush = previous !== undefined && previous !== 'done';
          const resolved = checkRunSource(member.sessionId);
          if (resolved === 'pending') {
            // Remember only a real transition: a conversation already finished on the first look
            // (after a reload) must stay quiet even when the source read settles later.
            if (shouldPush) pendingDone.set(member.sessionId, base);
            continue;
          }
          const wasPending = pendingDone.has(member.sessionId);
          pendingDone.delete(member.sessionId);
          if (resolved === 'schedule') continue;
          unmuteNotice(member.sessionId);
          // Update an existing done notice when only its subagent/job chips changed; a notice the
          // reader dismissed (none left) is only re-added on a real transition.
          const extrasChanged = existing !== null && existing.phase === 'done'
            && ((existing.subagents ?? 0) !== (base.subagents ?? 0) || (existing.jobs ?? 0) !== (base.jobs ?? 0));
          if (wasPending === true || shouldPush || extrasChanged) {
            pushNotice({ ...base, phase: 'done', read: existing?.read === true || member.sessionId === visible });
          }
        } else if (previous !== undefined) {
          pendingDone.delete(member.sessionId);
          unmuteNotice(member.sessionId);
          // Back to idle: a finished notice waits for the reply; anything else is cleared. Its chips
          // still track any subagent/job left over from the finished run.
          if (existing?.phase !== 'done') {
            dismissNoticeFor(member.sessionId);
          } else if ((existing.subagents ?? 0) !== (base.subagents ?? 0) || (existing.jobs ?? 0) !== (base.jobs ?? 0)) {
            pushNotice({ ...base, phase: 'done', read: existing.read === true || member.sessionId === visible });
          }
        }
      }
    }
    jobSync();
  };
  let jobSync = () => {};

  const syncSessions = () => {
    sessionList ??= ctx.get('sessions')?.list;
    if (sessionList === undefined || sessionList === null) return;
    const snapshot = sessionList.getSnapshot();
    if (snapshot === lastSnapshot) {
      // The list may be unchanged while a /clear plan waits for this client.
      void checkClearedSession();
      return;
    }
    lastSnapshot = snapshot;
    const byId = snapshot?.byId ?? {};
    setSessionIndex(byId);
    const visibleSession = currentSessionIdOf(byId);
    setCurrentShellSessionId(visibleSession);
    latestTrace = { byId, visible: visibleSession };
    traceFinished(byId, visibleSession);
    // The Session on screen is the group's remembered place, however it was opened (a row click, a
    // shell list click, a shortcut). Without this a group switch returned to an older member.
    const where = memberOfSession(latestBoardState, visibleSession);
    if (where !== null && where !== undefined) rememberMember(where.group.id, where.member.id);
    void checkClearedSession();
  };

  // Background jobs: the shell streams a job roster per Session, so watch only the member Sessions
  // that are running or already carry a live job (a live job outlives the run that started it);
  // an idle Session costs no stream. Counts feed the member rows and notice cards so "background
  // job running" reads differently from "the agent is thinking".
  ctx.inject(['jobs'], (jobCtx) => {
    const jobs = jobCtx.get('jobs');
    if (jobs?.state === undefined || typeof jobs.watchRows !== 'function') return undefined;
    const watched = new Map(); // sessionId -> release
    const liveStatus = new Set(['running', 'stopping']);
    let syncing = false;
    let dirty = false;
    const syncJobs = () => {
      if (syncing === true) {
        dirty = true;
        return;
      }
      syncing = true;
      let changed = false;
      try {
        do {
          dirty = false;
          const snapshot = typeof jobs.state.getSnapshot === 'function' ? jobs.state.getSnapshot() : jobs.state;
          const rows = snapshot?.rows ?? {};
          const members = new Set();
          for (const group of latestBoardState?.data?.groups ?? []) {
            if (group.archived === true) continue;
            for (const member of group.members ?? []) members.add(member.sessionId);
          }
          const counts = {};
          for (const [sessionId, list] of Object.entries(rows)) {
            if (members.has(sessionId) !== true) continue;
            const live = (Array.isArray(list) ? list : [])
              .filter((job) => job?.owner === sessionId && liveStatus.has(job?.status)).length;
            if (live > 0) counts[sessionId] = live;
          }
          if (setJobCounts(counts) === true) changed = true;
          const byId = latestTrace?.byId ?? {};
          const wanted = new Set();
          for (const member of members) {
            const status = sessionStatusOf(member);
            const running = (status?.running ?? byId[member]?.running) === true;
            if (running === true || counts[member] !== undefined) wanted.add(member);
          }
          for (const sessionId of wanted) {
            if (watched.has(sessionId)) continue;
            try {
              watched.set(sessionId, jobs.watchRows(sessionId));
            } catch {
              /* no job rows for this Session; it just has no job count */
            }
          }
          for (const [sessionId, release] of [...watched]) {
            if (wanted.has(sessionId)) continue;
            watched.delete(sessionId);
            try { release?.(); } catch { /* already released */ }
          }
        } while (dirty === true);
      } finally {
        syncing = false;
      }
      if (changed === true) retrace();
    };
    const unsubscribe = typeof jobs.state.subscribe === 'function' ? jobs.state.subscribe(syncJobs) : undefined;
    ctx.effect(() => () => {
      unsubscribe?.();
      for (const release of watched.values()) {
        try { release?.(); } catch { /* already released */ }
      }
      watched.clear();
    }, 'session-cards: background job rows');
    jobSync = syncJobs;
    syncJobs();
    return () => {};
  });

  let clearedCheckAt = 0;

  /**
   * `/clear` moves the view from the Client, using the shell's own creation path.
   *
   * A Session created on the Host and opened by id lands on the shell's draft page ("choose a
   * workspace", default preset, no caret), so the blank conversation is created here instead — the
   * same route the sidebar's "New session in …" action takes.
   */
  const runClear = async (plan) => {
    const sessions = ctx.get('sessions');
    const controller = getController();
    if (sessions?.create === undefined || controller === null || controller === undefined) return;
    // A group chat is not a member Session: clearing it would archive the chat itself.
    const membership = membershipTransfer(latestBoardState?.data?.groups, plan.source, '');
    if (membership?.kind === 'chat') {
      publish('sessionCardsClearRefused=group-chat');
      return;
    }
    const request = {};
    if (typeof plan.workspaceId === 'string') request.workspaceId = plan.workspaceId;
    if (typeof plan.preset === 'string') request.agentPreset = plan.preset;
    let sessionId;
    try {
      sessionId = await sessions.create(request);
    } catch (failure) {
      publish(`sessionCardsClearCreate=${failure instanceof Error ? failure.message : String(failure)}`.slice(0, 160));
      return;
    }
    if (typeof sessionId !== 'string' || sessionId.length === 0) return;
    // Keep the configured preset on the new conversation: the picker's own API, not a click.
    if (typeof plan.preset === 'string') {
      try {
        await ctx.get('agentPresets')?.select?.(sessionId, plan.preset);
      } catch (failure) {
        publish(`sessionCardsClearPreset=${failure instanceof Error ? failure.message : String(failure)}`.slice(0, 160));
      }
    }
    // The shell ignores an open for an identity it does not carry yet: wait for the row, retain it
    // so it is loaded, then open — and check that the view actually moved, retrying while it has not.
    const known = (id) => sessionList?.getSnapshot()?.byId?.[id] !== undefined;
    for (let attempt = 0; attempt < 20 && known(sessionId) !== true; attempt += 1) {
      await new Promise((resolve) => { window.setTimeout(resolve, 100); });
    }
    try {
      ctx.get('sessions')?.retain?.(sessionId, { source: 'session-cards-clear' });
    } catch {
      /* retaining is best effort */
    }
    let moved = false;
    for (let attempt = 0; attempt < 8 && moved !== true; attempt += 1) {
      ctx.get('uiWorkspace')?.openSession(sessionId);
      await new Promise((resolve) => { window.setTimeout(resolve, 250); });
      moved = getCurrentShellSessionId() === sessionId;
    }
    publish(`sessionCardsClearSwitch=${moved === true ? 'moved' : 'stuck'}:${sessionId}`.slice(0, 160));
    pullFocusToComposer();
    if (plan.model !== null) void controller.applyClearModel(sessionId).catch(() => {});
    // Keep the member's place on the board: same alias, new Session, then drop the old record.
    if (moved === true && membership?.kind === 'transfer') {
      try {
        await controller.execute({
          commandId: newCommandId(),
          action: 'addMember',
          groupId: membership.groupId,
          member: { sessionId, alias: membership.alias },
        });
        await controller.execute({
          commandId: newCommandId(),
          action: 'removeMember',
          groupId: membership.groupId,
          memberId: membership.oldMemberId,
        });
        publish(`sessionCardsClearMember=${membership.groupId}`.slice(0, 160));
        // The blank Session takes the replaced member's place inside its bundle.
        const added = (latestBoardState?.data?.groups ?? [])
          .find((entry) => entry.id === membership.groupId)
          ?.members?.find((entry) => entry.sessionId === sessionId);
        if (added !== undefined) {
          setBundles(replaceInBundle(bundlesOf(), membership.groupId, membership.oldMemberId, added.id));
        }
      } catch (failure) {
        publish(`sessionCardsClearMemberFailed=${failure instanceof Error ? failure.message : String(failure)}`.slice(0, 160));
      }
    }
    // Archive the replaced Session only once the view is really on the new one: archiving it while
    // it was still on screen dropped the shell to its draft page.
    if (moved === true) {
      window.setTimeout(() => {
        void controller.finishClear().catch(() => {});
      }, 500);
    }
    // Archiving the replaced Session is deliberately left to the reader: doing it here dropped the
    // shell to its draft page ("choose a workspace") while the view was still on the old Session.
  };

  const checkClearedSession = async () => {
    const at = Date.now();
    if (at - clearedCheckAt < 2000) return;
    clearedCheckAt = at;
    const controller = getController();
    if (controller === null || controller === undefined) return;
    try {
      const answer = await controller.takeClearPlan();
      const plan = answer?.plan;
      if (plan !== null && plan !== undefined) await runClear(plan);
    } catch (failure) {
      publish(`sessionCardsClearHandoff=${failure instanceof Error ? failure.message : String(failure)}`.slice(0, 160));
    }
  };

  ctx.inject(['sessions'], (scoped) => {
    sessionList = scoped.get('sessions')?.list ?? sessionList;
    try {
      syncSessions();
    } catch (failure) {
      publish(`sessionCardsSessionIndexError=${failure instanceof Error ? failure.message : String(failure)}`);
    }
    return () => {};
  });

  ctx.effect(() => {
    // The store's notification API is not part of any plugin contract, so a light poll keeps the
    // member status honest when subscribing is not available; a poll that finds the same snapshot
    // costs one reference comparison.
    const off = typeof sessionList?.subscribe === 'function' ? sessionList.subscribe(syncSessions) : undefined;
    const timer = typeof window.setInterval === 'function' ? window.setInterval(syncSessions, 1000) : undefined;
    return () => {
      off?.();
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, 'session-cards: session index');

  // The group chat is an ordinary Session: route `@member` from it into that member's Session, and
  // mirror the member's answers back into it as lines.
  const chatEngine = createGroupChat({
    sessions: () => ctx.get('sessions'),
    controller: () => getController(),
    openSession: (sessionId) => ctx.get('uiWorkspace')?.openSession(sessionId),
    membersOf: (groupId) => (latestBoardState?.data?.groups ?? []).find((group) => group.id === groupId)?.members ?? [],
    seedLine: () => t('groupChatReady'),
    publish,
  });
  setGroupChat(chatEngine);

  // Entering a Session puts the keyboard in its conversation, not in whatever sits on the right.
  const focusKeeper = createFocusKeeper({
    currentSessionId: () => getCurrentShellSessionId(),
    subscribe: (listener) => subscribeCurrentSession(listener),
    publish,
  });
  ctx.effect(() => () => focusKeeper.stop(), 'session-cards: focus stays left');

  // Read the view state once, then keep it in memory: switching must not wait on a round trip.
  const readUiState = () => {
    const controller = getController();
    if (controller === null || controller === undefined) return;
    void controller.uiState().then(adoptUiState).catch(() => {});
  };
  readUiState();
  runtimeListeners.add(readUiState);

  // The panel follows the visible Session; a group switch sets the same value earlier.
  ctx.effect(
    () => subscribeCurrentSession(() => {
      const visibleSession = getCurrentShellSessionId();
      // Only follow when the group on screen does not already own this Session: a Session can belong to
      // several groups, and "the first group that has it" is not the one the reader switched to.
      if (activeGroupHasSession(latestBoardState, visibleSession) !== true) {
        const owner = groupOfSession(latestBoardState, visibleSession);
        if (owner !== null) adoptGroupOfSession(owner.group.id);
      }
    }),
    'session-cards: active group follows the Session',
  );
  // Routing follows the board: every live group's chat and members are watched once.
  const followChats = () => {
    for (const group of latestBoardState?.data?.groups ?? []) {
      if (group.archived === true) continue;
      void chatEngine.follow(group.id);
    }
  };
  runtimeListeners.add(followChats);
  ctx.effect(() => () => {
    runtimeListeners.delete(followChats);
    chatEngine.stop();
  }, 'session-cards: group chat');
  window.setTimeout(followChats, 0);

  // Remember where the reader was in each Session, and hold that place while an answer streams in.
  ctx.effect(
    () => createReadingMemory({ subscribeCurrentSession, currentSessionId: getCurrentShellSessionId, publish }),
    'session-cards: reading memory',
  );

  // Member status where the shell already is: a strip in every member conversation's header, and the
  // member alias on the shell's own session rows. The sidebar browsing region cannot be taken over
  // (it is a single "declaring is claiming" slot), so the status rides the rows instead.
  ctx.slots.inject('conversation.session.header.utilities', () =>
    ctx.slots.register(
      { name: 'conversation.session.header.utilities', id: 'session-cards-reading-anchor', order: 6, locale: NS },
      ReadingAnchor,
    ),
  );
  ctx.slots.inject('sidebar.session.row.trailing', () =>
    ctx.slots.register(
      { name: 'sidebar.session.row.trailing', id: 'session-cards-alias', order: 5, locale: NS },
      SessionRowAlias,
    ),
  );

  // Member keys follow the visible Session: inside a member's conversation Alt+1…9 and Alt+↑↓ work
  // without opening the board first. An explicit "back to board" stands them down until the user
  // switches Session again.
  let keysStoodDown = false;
  let followedSession;
  ctx.effect(() => {
    const sync = () => {
      const sessionId = getCurrentShellSessionId();
      if (sessionId !== followedSession) {
        followedSession = sessionId;
        keysStoodDown = false;
      }
      const owner = groupOfSession(latestBoardState, sessionId);
      const on = owner !== null && keysStoodDown !== true;
      followProbe.member = owner === null ? 'none' : (owner.member?.alias ?? 'chat');
      followProbe.taken = on ? 'keys-on' : 'keys-off';
      setFocus({ on });
      publish(`sessionCardsFollow=${describeFollow()}`);
    };
    runtimeListeners.add(sync);
    const unsubscribe = subscribeCurrentSession(sync);
    sync();
    return () => {
      unsubscribe();
      runtimeListeners.delete(sync);
    };
  }, 'session-cards: member keys follow the visible session');

  const openMember = (member) => {
    const current = getCurrentShellSessionId();
    if (current !== undefined && current !== member.sessionId) {
      pushSessionHistory(current);
    }
    setFocus({ memberId: member.id });
    const workspace = ctx.get('uiWorkspace');
    if (workspace === undefined || workspace === null) {
      publish(`sessionCardsNoWorkspace=${member.alias}`);
      return;
    }
    workspace.openSession(member.sessionId);
    // Reveal the conversation *after* the navigation, once. Three delayed switches made the panel
    // churn — the right sidebar's file tree collapsed on every member switch, losing its place.
    window.setTimeout(() => ctx.get('layout')?.selectPanel(null), 0);
    publish(`sessionCardsOpened=${member.alias}`);
    // A click on a row leaves the focus on our own button; opening a member always hands the
    // keyboard back to the conversation (the board has its own copy of this, see view/board.js).
    pullFocusToComposer();
  };

  /**
   * Open a finished conversation from its notice and clear the notice.
   *
   * A function declaration on purpose: the overlay slot can render before this part of `apply`
   * runs, and a `const` arrow was then in its temporal dead zone.
   */
  function openFromNotice(notice) {
    // Opening the conversation does not consume its notice: only replying (the next run) does, so a
    // click, a keyboard pick and any other route in leave the notice where it is.
    const found = memberOfSession(latestBoardState, notice?.sessionId);
    if (found !== null && found !== undefined) openMember(found.member);
  }

  const enterFocusImpl = (options) => {
    keysStoodDown = false;
    setFocus({ on: true });
    // Show whatever the shell has selected; switching members is an explicit key or click so
    // entering the group view never jumps the conversation somewhere unexpected. `clearPanel` is
    // false when a switch follows immediately: clearing the panel in the same tick made the shell
    // re-apply the previous session and swallow the switch.
    if (options?.clearPanel !== false) ctx.get('layout')?.selectPanel(null);
  };
  const exitFocusImpl = () => {
    keysStoodDown = true;
    setFocus({ on: false });
    ctx.get('layout')?.selectPanel(PANEL_ID);
  };
  // Alt+O must never toggle twice for one press (key repeat, or a second keyboard layer): the
  // notepad would open and close in the same instant, looking like the caret bounced back.
  let lastNoteToggle = 0;
  // The focus-mode actions are the only part of the wiring the keyboard layer and the views call
  // back into; they are installed here so nothing else has to know about ctx.
  setNavActions({
    enterFocus: enterFocusImpl,
    exitFocus: exitFocusImpl,
    openMember,
    toggleNote: () => {
      try {
        const now = Date.now();
        if (now - lastNoteToggle < 350) return;
        lastNoteToggle = now;
        const sidebarRight = ctx.get('sidebarRight');
        const sessionId = getCurrentShellSessionId();
        const tabs = sidebarRight?.tabsIn?.(sessionId) ?? [];
        const open = tabs.find((tab) => tab?.kind === NOTE_TAB_KIND);
        if (open !== undefined) {
          sidebarRight.closeIn?.(sessionId, open.id);
          pullFocusToComposer(undefined, true);
          return;
        }
        requestNoteFocus();
        sidebarRight?.openTab?.(NOTE_TAB_KIND);
        // The shell sometimes hands the focus back to the composer while it reveals the right
        // sidebar, which read as the caret flashing in the notepad and jumping back. Re-take it
        // for a moment unless the reader has moved to some other control on purpose.
        for (const delay of [120, 350, 600]) {
          window.setTimeout(() => {
            const note = document.querySelector('.dsc-notepad');
            if (note === null) return;
            const active = document.activeElement;
            const inNote = active instanceof HTMLElement && note.contains(active);
            if (inNote) return;
            const free = active === null || active === document.body
              || (active instanceof HTMLElement && active.hasAttribute('data-composer-input'));
            if (free !== true) return;
            const areas = [...note.querySelectorAll('.dsc-notepad-text')];
            const target = areas[areas.length - 1];
            if (target === undefined) return;
            target.focus();
            const end = target.value.length;
            target.setSelectionRange(end, end);
          }, delay);
        }
      } catch {
        /* no conversation on screen: there is no right sidebar to open the notepad in */
      }
    },
    jumpNotice: () => {
      const notice = nextNoticeOf();
      if (notice !== null) openFromNotice(notice);
    },
    chooseNotice: (index) => {
      const notice = orderedNotices()[index - 1];
      if (notice === undefined) return;
      setNoticeSelected(notice.sessionId);
      openFromNotice(notice);
    },
    // Writes go through the plugin's own unit, never through the board snapshot.
    renameMember: (groupId, memberId, alias) => {
      const controller = getController();
      if (controller === null || controller === undefined) return;
      void controller.execute({
        commandId: newCommandId(), action: 'renameMember', groupId, memberId, alias,
      }).catch(() => {});
    },
    persistUi: (patch) => {
      const controller = getController();
      if (controller === null || controller === undefined) return;
      void controller.setUiState(patch).then(adoptUiState).catch(() => {});
    },
  });

  // The window keyboard layer: member switching, question cards, approvals and scrolling.
  createKeyboardLayer(ctx, { publish });

  // The composer's `@` menu belongs to the shell; members are contributed into it as one trigger
  // source, so the pick list, the caret and the insertion all stay the shell's business.
  //
  // `inject`, not `get`: the trigger service may be registered after this plugin's own apply runs,
  // and a one-shot `get` would then miss it forever — silently, because the guard has nowhere to
  // report to. The marker recorded first is what makes that difference visible from inspection.
  publish(`sessionCardsMentionService=${ctx.get('inputTriggers')?.registerSource ? 'present' : 'absent-at-apply'}`);
  const mentionJob = ctx.inject(['inputTriggers'], (triggerCtx) => {
    const api = triggerCtx.get('inputTriggers');
    if (api?.registerSource === undefined) {
      publish('sessionCardsMentionService=no-registerSource');
      return undefined;
    }
    publish('sessionCardsMentionService=ready');
    return api.registerSource(createMemberMentionSource({
      board: () => latestBoardState,
      subscribe: (listener) => {
        const controller = getController();
        if (controller === null || controller === undefined) return () => {};
        return controller.subscribe(listener);
      },
      publish,
    }));
  });
  // `inject` waits for the service, so this must not be awaited — but a rejected registration
  // (a duplicate source name, for one) has to reach the inspection marker instead of vanishing.
  if (mentionJob !== null && typeof mentionJob?.catch === 'function') {
    mentionJob.catch((failure) => {
      publish(`sessionCardsMentionSourceError=${String(failure?.message ?? failure).slice(0, 90)}`);
    });
  }

  } catch (failure) {
    publish(`sessionCardsWiringError=${(failure instanceof Error ? failure.message : String(failure)).slice(0, 90)}`);
  }

  await ctx.inject(['remote.sessionCards'], (activeCtx) => {
    const next = new Controller(activeCtx.remote.sessionCards);
    setController(next);
    void next.prime();
    return () => {
      next.dispose();
      if (getController() === next) setController(null);
    };
  });

  // The board is a client capability: another surface can open it from code, and its presence
  // reports that this half mounted its Remote namespace successfully.
  ctx.provide('sessionCards', {
    open: () => ctx.get('layout')?.selectPanel(PANEL_ID),
  });

  publish('sessionCardsReady');



}
