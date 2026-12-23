/** Controller, its hooks, the focus store and the navigation actions. */
import React from 'react';
import { displayRows } from '../../lib/bundle.js';
import { attentionOrder, dismissNotice, noteFinished } from '../../lib/notify.js';

const h = React.createElement;

const EMPTY_STATE = { data: null, error: null, busy: false, groupId: null };

/**
 * Reads the board through the Host Remote namespace: one long-poll at a time, reconnecting
 * after a failure, and one queued mutation at a time so two clicks cannot interleave.
 */
class Controller {
  constructor(remote) {
    this.remote = remote;
    this.state = EMPTY_STATE;
    this.listeners = new Set();
    this.life = new AbortController();
    // `life` ends the moment the last polling surface unmounts, but a call the user starts from a
    // conversation (a member shortcut, a submission) has to outlive that surface. Those calls ride
    // `disposal`, which only `dispose()` ends.
    this.disposal = new AbortController();
    this.running = false;
    this.attached = 0;
  }

  getSnapshot = () => this.state;

  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  update(patch) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  select = (groupId) => this.update({ groupId });

  reportError(error) {
    this.update({ error: error instanceof Error ? error.message : String(error) });
  }

  accept(data) {
    if (this.state.data && data.revision < this.state.data.revision) return this.state.data;
    const usable = (id) => data.groups.some((group) => group.id === id && !group.archived);
    const groupId = this.state.groupId && usable(this.state.groupId)
      ? this.state.groupId
      : data.groups.find((group) => !group.archived)?.id ?? null;
    // Mirror for the keyboard: it must resolve members without any surface being mounted.
    latestBoardState = { data, groupId };
    this.update({ data, error: null, groupId });
    return data;
  }

  async options() {
    const result = await this.remote.options({}, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  async start() {
    if (this.running) return;
    this.running = true;
    try {
    while (!this.life.signal.aborted) {
      try {
        const result = this.state.data
          ? await this.remote.watch({ revision: this.state.data.revision }, this.life.signal)
          : await this.remote.snapshot({}, this.life.signal);
        if (!result.ok) throw result.error;
        this.accept(result.value);
      } catch (error) {
        if (this.life.signal.aborted) return;
        this.reportError(error);
        await new Promise((done) => {
          const timer = setTimeout(done, RECONNECT_MS);
          this.life.signal.addEventListener('abort', () => { clearTimeout(timer); done(); }, { once: true });
        });
      }
    }
    } finally {
      this.running = false;
    }
  }

  /**
   * One side question answered by a fork of this Session.
   *
   * It gets its own cancellation, not the controller lifetime: a fork reads the whole conversation and
   * takes a while, and tying it to the surface's signal aborted it whenever the UI moved.
   */
  async btw(request) {
    const controller = new AbortController();
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      controller.abort();
    }, 620000);
    try {
      const result = await this.remote.btw(request, controller.signal);
      if (!result.ok) throw result.error;
      return result.value;
    } catch (failure) {
      // The transport says "aborted" for a timeout and for a reconnect alike; name the real one.
      if (expired === true) throw new Error('旁路超过 10 分钟没有完成，已取消');
      const message = failure instanceof Error ? failure.message : String(failure);
      if (/abort/i.test(message)) throw new Error('旁路调用被中断（页面重连或刷新），可以重试');
      throw failure;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Merge one side thread into this Session's conversation.
   *
   * Its own cancellation, for the same reason as `btw`: delivery resumes the Session and can take a
   * while, and the surface's lifetime signal aborted it whenever the panel re-rendered.
   */
  async btwMerge(request) {
    const controller = new AbortController();
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      controller.abort();
    }, 180000);
    try {
      const result = await this.remote.btwMerge(request, controller.signal);
      if (!result.ok) throw result.error;
      return result.value;
    } catch (failure) {
      if (expired === true) throw new Error('合入超时（3 分钟），已取消，可以重试');
      const message = failure instanceof Error ? failure.message : String(failure);
      if (/abort/i.test(message)) throw new Error('合入被中断（页面重连或刷新），可以重试');
      throw failure;
    } finally {
      clearTimeout(timer);
    }
  }

  /** The plugin's own view state (group order, remembered members), kept Host side. */
  /** A blank conversation in this Session's workspace, to bundle with it. */
  async bundleBlank(sessionId, cwd) {
    const request = typeof cwd === 'string' && cwd.length > 0 ? { sessionId, cwd } : { sessionId };
    const result = await this.remote.bundleBlank(request, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  /** Read a conversation's notepad; null until something is written. */
  async noteGet(sessionId) {
    const result = await this.remote.noteGet({ sessionId }, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  /** Replace a conversation's notepad (debounced by the panel). */
  async noteSave(sessionId, note) {
    const result = await this.remote.noteSave({ sessionId, note }, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  /** Archive the Session the finished `/clear` replaced. */
  async finishClear() {
    const result = await this.remote.finishClear({}, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  /** What a `/clear` asked for: the Session to replace and the settings to keep. */
  async takeClearPlan() {
    const result = await this.remote.takeClearPlan({}, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  /** Put the replaced Session's model onto the Client-created blank Session. */
  async applyClearModel(sessionId) {
    const result = await this.remote.applyClearModel({ sessionId }, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  async uiState() {
    const result = await this.remote.uiState({}, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  async setUiState(patch) {
    const result = await this.remote.setUiState(patch, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  /** The Session hosting one group's chat (created on first use, Host side). */
  async chatSession(groupId) {
    const result = await this.remote.chatSession({ groupId }, this.disposal.signal);
    if (!result.ok) throw result.error;
    return result.value;
  }

  async execute(command) {
    if (this.state.busy) throw new Error('busy');
    this.update({ busy: true, error: null });
    try {
      const result = await this.remote.execute(command, this.disposal.signal);
      if (!result.ok) throw result.error;
      // The caller needs the committed snapshot: pairing a blank member must not guess with a timer.
      return this.accept(result.value);
    } catch (error) {
      this.reportError(error);
      throw error;
    } finally {
      this.update({ busy: false });
    }
  }

  /** One snapshot at mount: the keyboard resolves members before any surface is opened. */
  async prime() {
    try {
      const result = await this.remote.snapshot({}, this.disposal.signal);
      if (result.ok) this.accept(result.value);
    } catch {
      /* the surfaces retry; a failed prime must not disturb activation */
    }
  }

  /** Each visible surface retains polling; the last release stops it. */
  attach() {
    this.attached += 1;
    if (this.attached !== 1) return;
    if (this.life.signal.aborted) this.life = new AbortController();
    void this.start();
  }

  detach() {
    this.attached = Math.max(0, this.attached - 1);
    if (this.attached === 0) this.life.abort();
  }

  dispose() {
    this.life.abort();
    this.disposal.abort();
    this.listeners.clear();
  }
}

// The controller arrives asynchronously; the panel renders before it exists.
let controller = null;
const runtimeListeners = new Set();
const runtime = {
  subscribe: (listener) => {
    runtimeListeners.add(listener);
    return () => runtimeListeners.delete(listener);
  },
  getSnapshot: () => controller,
};

// Temporary M2 probe: the member picker's Remote outcome is republished into an inert keyed cell so
// Client inspection can read what the picker actually saw. Replaced by M3's real status surface.

function useController() {
  return React.useSyncExternalStore(runtime.subscribe, runtime.getSnapshot);
}

function useControllerState(active) {
  const subscribe = React.useCallback(
    (listener) => (active ? active.subscribe(listener) : () => {}),
    [active],
  );
  const getSnapshot = React.useCallback(
    () => (active ? active.getSnapshot() : EMPTY_STATE),
    [active],
  );
  return React.useSyncExternalStore(subscribe, getSnapshot);
}

function newCommandId() {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  return `cmd-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}


let focusCtx = null;
let focusState = { on: false, groupId: null, memberId: null };
const focusListeners = new Set();
const focusStore = {
  subscribe: (listener) => {
    focusListeners.add(listener);
    return () => focusListeners.delete(listener);
  },
  getSnapshot: () => focusState,
};
function setFocus(patch) {
  focusState = { ...focusState, ...patch };
  for (const listener of focusListeners) listener();
}
function useFocus() {
  return React.useSyncExternalStore(focusStore.subscribe, focusStore.getSnapshot);
}

/**
 * Members of the group the reader is working in.
 *
 * The active group comes first: it is what the panel shows and what a group switch set, and it
 * follows the visible Session. Falling back to the first group — as this once did — made `Alt+digit`
 * jump to the first group's member and drag the panel back there with it.
 */
function groupMembersOf(state) {
  const groups = (state.data?.groups ?? []).filter((group) => !group.archived);
  // The Session on screen decides: `Alt+digit` must address the group the reader is looking at, not
  // fall back to the first one (which also dragged the panel back there).
  const visible = groupOfSession(state, getCurrentShellSessionId(), activeGroupId)?.group;
  const group = visible
    ?? groups.find((candidate) => candidate.id === activeGroupId)
    ?? groups.find((candidate) => candidate.id === state.groupId)
    ?? groups[0];
  // Shortcuts address ROWS, not members: a bundled partner is folded into its primary row, so its
  // old number must belong to the next member instead of opening a conversation out of the bundle.
  return displayRows(group, uiState.bundles ?? []).map((row) => row.member);
}
// Mirror of the latest board snapshot: the keyboard must resolve members even when no surface is
// mounted, so it reads this instead of a render-time variable.
let latestBoardState = { data: null, groupId: null };
// The Conversation the shell currently shows, plus the members we jumped from, so a keyboard
// "back" returns to the previous Conversation instead of guessing.
let currentShellSessionId;
const navHistory = [];

/** The member list that replaces the sidebar browsing region in focus mode. */

const EMPTY_SESSIONS = {};

/** What the "member keys follow the visible session" wiring observed, for one-shot diagnosis. */
export const followProbe = { props: 'no', current: 'none', member: 'none', taken: 'no' };
export const describeFollow = () => `props=${followProbe.props}:cur=${followProbe.current}:member=${followProbe.member}:taken=${followProbe.taken}`;

/**
 * The shell's session nodes, fed from `ctx.sessions.list` by apply(). A store of our own, because
 * the header and row seats hand us only a sessionId — their standardProps do not carry this data.
 */
let sessionIndexState = EMPTY_SESSIONS;
const sessionIndexListeners = new Set();
const sessionIndexStore = {
  subscribe: (listener) => {
    sessionIndexListeners.add(listener);
    return () => sessionIndexListeners.delete(listener);
  },
  getSnapshot: () => sessionIndexState,
};
export const useSessionIndex = () => React.useSyncExternalStore(sessionIndexStore.subscribe, sessionIndexStore.getSnapshot);
export const setSessionIndex = (byId) => {
  const next = byId === null || byId === undefined ? EMPTY_SESSIONS : byId;
  if (next === sessionIndexState) return; // a poll that finds nothing new must not churn the tree
  sessionIndexState = next;
  for (const listener of sessionIndexListeners) listener();
};

/** The Session the main view retains — the same rule the shell's own browser uses. */
export const currentSessionIdOf = (byId) => Object.values(byId ?? {}).find((session) => (session.retainedBy?.mainView ?? 0) > 0)?.id;

/** The keyboard layer reports a real scroll gesture here; the reading memory listens to it. */
let readingGesture = null;
export const setReadingGesture = (handler) => {
  readingGesture = handler;
};
export const noteReadingGesture = () => {
  readingGesture?.();
};

/** The chat engine, created by apply(): the view sends through it. */
let groupChat = null;
export const setGroupChat = (engine) => {
  groupChat = engine;
};
export const getGroupChat = () => groupChat;

/** The group a Session belongs to — as a member, or as the group's own chat Session. */
/**
 * Which group owns a Session.
 *
 * A Session may sit in more than one group, so the caller passes the group it is already working in:
 * an unqualified "first match" sent the panel back to the first group after a switch.
 */
export function groupOfSession(boardState, sessionId, preferGroupId) {
  if (sessionId === undefined || sessionId === null) return null;
  const matches = [];
  for (const group of boardState?.data?.groups ?? []) {
    if (group.archived === true) continue;
    if (group.chatSessionId !== undefined && group.chatSessionId !== null && group.chatSessionId === sessionId) {
      matches.push({ group, member: null });
      continue;
    }
    const member = group.members.find((candidate) => candidate.sessionId === sessionId);
    if (member !== undefined) matches.push({ group, member });
  }
  return matches.find((match) => match.group.id === preferGroupId) ?? matches[0] ?? null;
}

/** Whether the group the panel is on already contains this Session (it may contain others too). */
export function activeGroupHasSession(boardState, sessionId) {
  if (sessionId === undefined || sessionId === null || activeGroupId === null) return false;
  const group = (boardState?.data?.groups ?? []).find((candidate) => candidate.id === activeGroupId);
  if (group === undefined || group.archived === true) return false;
  if (group.chatSessionId !== undefined && group.chatSessionId !== null && group.chatSessionId === sessionId) return true;
  return group.members.some((member) => member.sessionId === sessionId);
}

/** The group member that owns a Session, if any: this is what makes the member list follow it. */
export function memberOfSession(boardState, sessionId) {
  if (sessionId === undefined || sessionId === null) return null;
  for (const group of boardState?.data?.groups ?? []) {
    if (group.archived === true) continue;
    const member = group.members.find((candidate) => candidate.sessionId === sessionId);
    if (member !== undefined) return { group, member };
  }
  return null;
}

/**
 * What a member is doing, from the same shell fields its own session list uses: a pending
 * interaction (approval / plan review / question), running, just finished, or idle.
 */
// Live background jobs per member Session, from the shell's `jobs` service. The stream is per
// Session, so the plugin only watches the ones that are running or already carry a live job; the
// count is published here so the rows and the notice cards can tell "background job running" from
// "the agent itself is thinking".
let jobCounts = {};
const jobCountListeners = new Set();
export const setJobCounts = (counts) => {
  const next = {};
  for (const [sessionId, count] of Object.entries(counts ?? {})) {
    if (typeof count === 'number' && count > 0) next[sessionId] = count;
  }
  if (JSON.stringify(next) === JSON.stringify(jobCounts)) return false;
  jobCounts = next;
  for (const listener of jobCountListeners) listener();
  return true;
};
export const jobCountOf = (sessionId) => jobCounts[sessionId] ?? 0;
export const useJobCounts = () => React.useSyncExternalStore(
  (listener) => {
    jobCountListeners.add(listener);
    return () => jobCountListeners.delete(listener);
  },
  () => jobCounts,
);

/** How many of this member's subagents are running right now (children come from its summary). */
export const activeSubagentCount = (member, sessions) => {
  const session = sessions?.[member?.sessionId];
  const catalog = session?.projectionValues?.subagentCatalog;
  if (!Array.isArray(catalog)) return 0;
  let count = 0;
  for (const child of catalog) {
    if (typeof child?.id !== 'string' || child?.mode === 'external') continue;
    const status = sessionStatusOf(child.id);
    const running = (status?.running ?? sessions?.[child.id]?.running) === true;
    if (running) count += 1;
  }
  return count;
};

export function memberStatus(member, sessions) {
  const session = sessions?.[member.sessionId];
  if (session === null || session === undefined) return { kind: 'idle', key: 'idle' };
  const subagents = activeSubagentCount(member, sessions);
  const jobs = jobCountOf(member.sessionId);
  if (session.pendingInteraction !== null && session.pendingInteraction !== undefined) {
    return { kind: 'waiting', key: 'statusWaiting', subagents, jobs };
  }
  const mainRunning = session.running === true || (session.runningSubagentCount ?? 0) > 0;
  if (mainRunning) return { kind: 'running', key: 'statusRunning', subagents, jobs };
  // The main turn has answered while subagents or background jobs keep working: that is "done"
  // (there is an answer to read), with the leftovers shown as chips — not "thinking".
  if (session.completed === true || subagents > 0 || jobs > 0) {
    return { kind: 'done', key: 'statusDone', subagents, jobs };
  }
  return { kind: 'idle', key: 'idle' };
}

// "Finished while you were looking at someone else": a small subscribable set so the mark is
// reactive, and it clears as soon as that member is selected or opened.
let unreadState = {};
const unreadListeners = new Set();
const unreadStore = {
  subscribe: (listener) => {
    unreadListeners.add(listener);
    return () => unreadListeners.delete(listener);
  },
  getSnapshot: () => unreadState,
};
const publishUnread = (next) => {
  unreadState = next;
  for (const listener of unreadListeners) listener();
};
export const useUnread = () => React.useSyncExternalStore(unreadStore.subscribe, unreadStore.getSnapshot);
/**
 * The shell's per-Session status store (running / pendingInteraction / completionUnread), captured
 * by the always-mounted sidebar entry. The Session list itself carries neither `completed` nor
 * `pendingInteraction`, so "the reply finished" was invisible without it.
 */
let sessionStatuses = null;
export const setSessionStatuses = (map) => {
  sessionStatuses = map instanceof Map ? map : null;
};
export const sessionStatusOf = (sessionId) => sessionStatuses?.get?.(sessionId) ?? null;

// A member whose current "done" state was already acknowledged must not be marked unread again by
// a later store update; leaving "done" (a new run) makes the next completion news again.
const seenDone = new Set();
export const markMemberSeen = (memberId) => {
  seenDone.add(memberId);
  if (unreadState[memberId] !== true) return;
  const next = { ...unreadState };
  delete next[memberId];
  publishUnread(next);
};
export const noteMemberStatus = (memberId, kind, viewing) => {
  if (kind !== 'done') {
    seenDone.delete(memberId);
    if (unreadState[memberId] === true) markMemberSeen(memberId);
    seenDone.delete(memberId);
    return;
  }
  if (viewing === true || seenDone.has(memberId)) {
    markMemberSeen(memberId);
    return;
  }
  if (unreadState[memberId] !== true) publishUnread({ ...unreadState, [memberId]: true });
};

// --- QQ-style notices: a Session finished a reply while you were looking elsewhere ---------------
const NOTICE_STORE = 'dsc.notices.v1';
/** Restore the notice list after a reload: it is the reader's running record, not a cache. */
const loadNotices = () => {
  try {
    if (typeof window === 'undefined' || window.sessionStorage === undefined) return [];
    const raw = window.sessionStorage.getItem(NOTICE_STORE);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) !== true) return [];
    return parsed.filter((entry) => typeof entry?.sessionId === 'string' && typeof entry?.phase === 'string');
  } catch {
    return [];
  }
};
let noticeState = loadNotices();
// Which notice is currently selected; declared here so the display order can pin it.
let noticeSelected = null;
const noticeListeners = new Set();
const noticeStore = {
  subscribe: (listener) => {
    noticeListeners.add(listener);
    return () => noticeListeners.delete(listener);
  },
  getSnapshot: () => noticeState,
};
// The displayed order: unread finished first, waiting, read finished, thinking. While a notice is
// selected it is pinned at its current place, so a status change elsewhere (or a new unread one)
// cannot push the selection down under the reader; switching the selection releases the pin.
let orderedSnapshot = attentionOrder(noticeState);
const refreshOrder = () => {
  const fresh = attentionOrder(noticeState);
  const selectedId = noticeSelected;
  if (selectedId !== null && Array.isArray(orderedSnapshot)) {
    const previousIndex = orderedSnapshot.findIndex((entry) => entry.sessionId === selectedId);
    const selectedNotice = fresh.find((entry) => entry.sessionId === selectedId);
    if (previousIndex >= 0 && selectedNotice !== undefined) {
      const rest = fresh.filter((entry) => entry.sessionId !== selectedId);
      rest.splice(Math.min(previousIndex, rest.length), 0, selectedNotice);
      orderedSnapshot = rest;
      return;
    }
  }
  orderedSnapshot = fresh;
};
const publishNotices = (next) => {
  noticeState = next;
  refreshOrder();
  try {
    if (typeof window !== 'undefined' && window.sessionStorage !== undefined) {
      window.sessionStorage.setItem(NOTICE_STORE, JSON.stringify(next));
    }
  } catch {
    /* storage unavailable: the notices still work for this page */
  }
  for (const listener of noticeListeners) listener();
};
export const useNotifications = () => React.useSyncExternalStore(noticeStore.subscribe, noticeStore.getSnapshot);
// The left cover lists the members; while it is on screen the notices live below it instead of
// floating over the shell, so the two never cover each other.
let coverOpen = false;
const coverListeners = new Set();
export const setCoverOpen = (open) => {
  const next = open === true;
  if (coverOpen === next) return;
  coverOpen = next;
  for (const listener of coverListeners) listener();
};
export const useCoverOpen = () => React.useSyncExternalStore(
  (listener) => {
    coverListeners.add(listener);
    return () => coverListeners.delete(listener);
  },
  () => coverOpen,
);

export const pushNotice = (notice) => {
  // The same state reported every tick must not re-render the stack or move the entry.
  const existing = noticeState.find((entry) => entry.sessionId === notice?.sessionId);
  if (existing !== undefined && existing.phase === notice.phase && existing.alias === notice.alias
    && existing.groupName === notice.groupName
    && (existing.subagents ?? 0) === (notice.subagents ?? 0)
    && (existing.jobs ?? 0) === (notice.jobs ?? 0)) return;
  const next = noteFinished(noticeState, notice);
  if (next === noticeState) return;
  publishNotices(next);
};
// A notice the reader clicked away must not pop straight back while its conversation is still in
// the same phase (the status stream re-emits running/waiting on every sync). A phase change lifts
// the mute.
const mutedNotices = new Map();
export const muteNotice = (sessionId, phase) => {
  if (typeof sessionId === 'string') mutedNotices.set(sessionId, phase ?? 'running');
};
export const unmuteNotice = (sessionId) => {
  mutedNotices.delete(sessionId);
};
export const noticeMuted = (sessionId, phase) => mutedNotices.get(sessionId) === phase;
export const dismissNoticeFor = (sessionId) => {
  const next = dismissNotice(noticeState, sessionId);
  if (next.length === noticeState.length) return;
  publishNotices(next);
};
// A finished notice is unread until its conversation is on screen; reading it only changes the
// mark — the entry stays put until the reader replies or clicks it away.
// Which source started the current run of a Session: the shell marks scheduled deliveries with
// `source.kind === 'schedule'` on the user message. Kept in a subscribable map so the board's
// "new" marker can step aside for automation runs (the notices already read the same map).
let runSources = {};
const runSourceListeners = new Set();
export const setRunSource = (sessionId, source) => {
  if (typeof sessionId !== 'string') return;
  const next = source === undefined || source === null ? null : String(source);
  if ((runSources[sessionId] ?? null) === next) return;
  const copy = { ...runSources };
  if (next === null) delete copy[sessionId];
  else copy[sessionId] = next;
  runSources = copy;
  for (const listener of runSourceListeners) listener();
};
export const runSourceOf = (sessionId) => runSources[sessionId];
export const useRunSources = () => React.useSyncExternalStore(
  (listener) => {
    runSourceListeners.add(listener);
    return () => runSourceListeners.delete(listener);
  },
  () => runSources,
);
export const markNoticeRead = (sessionId) => {
  if (typeof sessionId !== 'string') return;
  const index = noticeState.findIndex((entry) => entry.sessionId === sessionId
    && entry.phase === 'done' && entry.read !== true);
  if (index < 0) return;
  const next = noticeState.slice();
  next[index] = { ...next[index], read: true };
  publishNotices(next);
};
export const nextNoticeOf = () => orderedSnapshot[0] ?? null;
export const noticeFor = (sessionId) => noticeState.find((notice) => notice.sessionId === sessionId) ?? null;
/** Notices in the order they are shown and numbered (with the selected one pinned in place). */
export const orderedNotices = () => orderedSnapshot;
export const useOrderedNotices = () => React.useSyncExternalStore(noticeStore.subscribe, () => orderedSnapshot);

// "Notice mode": Alt+I turns the member digits into notice digits for one pick.
let noticeMode = false;
const noticeModeListeners = new Set();
export const setNoticeMode = (on) => {
  const next = on === true;
  if (noticeMode === next) return;
  noticeMode = next;
  if (next !== true) setNoticeSelected(null);
  for (const listener of noticeModeListeners) listener();
};
// Which notice was picked or walked to: it keeps a highlight box so the reader can see where the
// next Alt+digit will go even after the conversation opened.
const noticeSelectedListeners = new Set();
export const setNoticeSelected = (sessionId) => {
  const next = sessionId === undefined || sessionId === null ? null : String(sessionId);
  if (noticeSelected === next) return;
  noticeSelected = next;
  // A selection switch releases the previous pin (the old item may move now); the new selection is
  // pinned from its current place.
  refreshOrder();
  for (const listener of noticeSelectedListeners) listener();
};
export const useNoticeSelected = () => React.useSyncExternalStore(
  (listener) => {
    noticeSelectedListeners.add(listener);
    return () => noticeSelectedListeners.delete(listener);
  },
  () => noticeSelected,
);
export const noticeModeOf = () => noticeMode;
export const useNoticeMode = () => React.useSyncExternalStore(
  (listener) => {
    noticeModeListeners.add(listener);
    return () => noticeModeListeners.delete(listener);
  },
  () => noticeMode,
);

// --- wiring: index.js installs the controller and the focus-mode navigation implementations ---
export const setController = (next) => {
  controller = next;
  for (const listener of runtimeListeners) listener();
};
export const getController = () => controller;
export const setFocusCtx = (ctx) => {
  focusCtx = ctx;
};
export const getCurrentShellSessionId = () => currentShellSessionId;
const sessionListeners = new Set();
export const subscribeCurrentSession = (listener) => {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
};
export const setCurrentShellSessionId = (sessionId) => {
  if (currentShellSessionId === sessionId) return;
  currentShellSessionId = sessionId;
  for (const listener of sessionListeners) listener();
};
export const pushSessionHistory = (sessionId) => {
  navHistory.push(sessionId);
  if (navHistory.length > 24) navHistory.shift();
};
export const popSessionHistory = () => navHistory.pop();
let navActions = {
  enterFocus: () => {},
  exitFocus: () => {},
  openMember: () => {},
  persistUi: () => {},
  renameMember: () => {},
  jumpNotice: () => {},
  chooseNotice: () => {},
  toggleNote: () => {},
};
export const setNavActions = (actions) => {
  navActions = actions;
};
export const enterFocus = (options) => navActions.enterFocus(options);
export const exitFocus = () => navActions.exitFocus();
export const openMember = (member) => navActions.openMember(member);
export const jumpNotice = () => navActions.jumpNotice();
export const chooseNotice = (index) => navActions.chooseNotice(index);
export const toggleNote = () => navActions.toggleNote();
// Set when Alt+O opens the notepad so the panel takes the caret once it has loaded.
let noteFocusPending = false;
export const requestNoteFocus = () => { noteFocusPending = true; };
export const takeNoteFocus = () => {
  const pending = noteFocusPending;
  noteFocusPending = false;
  return pending;
};
/**
 * The plugin's own view state: the order the reader put the groups in, and the member each group was
 * last switched to. Kept in memory and persisted through `navActions.persistUi` — the board snapshot
 * itself is never extended, so an older build still reads it.
 */
let uiState = { groupOrder: [], lastMember: {} };
const uiListeners = new Set();
const uiStore = {
  subscribe: (listener) => {
    uiListeners.add(listener);
    return () => uiListeners.delete(listener);
  },
  getSnapshot: () => uiState,
};
const publishUi = (next) => {
  uiState = next;
  for (const listener of uiListeners) listener();
};
export const useUiState = () => React.useSyncExternalStore(uiStore.subscribe, uiStore.getSnapshot);
/** The member one group was last switched to, if any. */
export const lastMemberOf = (groupId) => uiState.lastMember[groupId] ?? null;
/**
 * The address this page was opened with.
 *
 * The shell removes the token from the address bar after boot, so a window opened later would lose
 * it; the address is captured at module load, which runs before that.
 */
const initialHref = typeof window === 'undefined' ? '' : window.location?.href ?? '';
/** Copy one Session id, with the fallback browsers still need outside a secure context. */
export const copySessionId = (sessionId) => {
  const text = String(sessionId ?? '');
  if (text.length === 0) return;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText !== undefined) {
      void navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    /* fall through to the textarea route */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  } catch {
    /* nothing else to try */
  }
};

export const adoptUiState = (value) => {
  if (value === null || value === undefined) return;
  const groupOrder = Array.isArray(value.groupOrder) ? value.groupOrder : [];
  const lastMember = value.lastMember ?? {};
  const bundles = Array.isArray(value.bundles) ? value.bundles : [];
  const same = groupOrder.join() === uiState.groupOrder.join()
    && JSON.stringify(lastMember) === JSON.stringify(uiState.lastMember)
    && JSON.stringify(bundles) === JSON.stringify(uiState.bundles ?? []);
  if (same !== true) publishUi({ groupOrder, lastMember, bundles });
};
/** Bundle relations the panel renders, kept in this plugin's own UI state. */
export const bundlesOf = () => uiState.bundles ?? [];
/** Persist a new bundle list, updating the panel in the same tick. */
export const setBundles = (bundles) => {
  const next = Array.isArray(bundles) ? bundles : [];
  publishUi({ ...uiState, bundles: next });
  navActions.persistUi({ bundles: next });
};
export const rememberMember = (groupId, memberId) => {
  if ((uiState.lastMember[groupId] ?? null) === memberId) return;
  const next = { ...uiState, lastMember: { ...uiState.lastMember, [groupId]: memberId } };
  publishUi(next);
  navActions.persistUi({ lastMember: next.lastMember });
};
export const renameMember = (groupId, memberId, alias) => navActions.renameMember(groupId, memberId, alias);

export const moveGroup = (groupId, delta) => {
  const current = orderedGroups(latestBoardState).map((group) => group.id);
  const from = current.indexOf(groupId);
  if (from < 0) return;
  const to = Math.max(0, Math.min(current.length - 1, from + delta));
  if (to === from) return;
  current.splice(to, 0, current.splice(from, 1)[0]);
  publishUi({ ...uiState, groupOrder: current });
  navActions.persistUi({ groupOrder: current });
};

/** Groups in the reader's order; unknown groups follow, by creation time. */
export const orderedGroups = (boardState) => {
  const groups = [...(boardState?.data?.groups ?? [])].filter((group) => group.archived !== true);
  const rank = new Map(uiState.groupOrder.map((id, index) => [id, index]));
  return groups.sort((a, b) => {
    const left = rank.has(a.id) ? rank.get(a.id) : Number.MAX_SAFE_INTEGER;
    const right = rank.has(b.id) ? rank.get(b.id) : Number.MAX_SAFE_INTEGER;
    return left - right || a.createdAt - b.createdAt;
  });
};

// Which group the member panel shows. It follows the visible Session, and a group switch sets it
// explicitly so the panel can change before the Session navigation settles.
let activeGroupId = null;
const activeGroupListeners = new Set();
const activeGroupStore = {
  subscribe: (listener) => {
    activeGroupListeners.add(listener);
    return () => activeGroupListeners.delete(listener);
  },
  getSnapshot: () => activeGroupId,
};
export const useActiveGroup = () => React.useSyncExternalStore(activeGroupStore.subscribe, activeGroupStore.getSnapshot);
export const setActiveGroup = (groupId) => {
  const next = groupId ?? null;
  if (next === activeGroupId) return;
  activeGroupId = next;
  for (const listener of activeGroupListeners) listener();
};

/**
 * A group switch is set before the shell has moved to that group's Session, so for a short while the
 * "active group follows the Session" rule must not undo it — that is what made a member shortcut
 * jump to the first group and drag the panel back with it.
 */
let switchGuard = { groupId: null, until: 0 };
export const noteGroupSwitch = (groupId) => {
  switchGuard = { groupId: groupId ?? null, until: Date.now() + 2500 };
};
/** Called when the visible Session changes: adopt its group unless a switch is still settling. */
export const adoptGroupOfSession = (groupId) => {
  if (groupId === null || groupId === undefined) return;
  if (switchGuard.groupId !== null && Date.now() < switchGuard.until && switchGuard.groupId !== groupId) return;
  switchGuard = { groupId: null, until: 0 };
  setActiveGroup(groupId);
};
export const selectMember = (member) => navActions.openMember(member);

export function stepMember(delta) {
    const members = groupMembersOf(latestBoardState);
    if (members.length === 0) return;
    const found = members.findIndex((member) => member.id === focusState.memberId);
    const index = found < 0 ? (delta > 0 ? 0 : members.length - 1) : (found + delta + members.length) % members.length;
    const next = members[index];
    if (next === undefined) return;
    if (!focusState.on) {
      enterFocus({ clearPanel: false });
      window.setTimeout(() => openMember(next), 0);
      return;
    }
    openMember(next);
}

export {
  EMPTY_STATE, Controller, useController, useControllerState, newCommandId, runtimeListeners,
  focusState, focusCtx, setFocus, useFocus, groupMembersOf, latestBoardState,
};
