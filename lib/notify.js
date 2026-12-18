/**
 * "Thinking or finished while you were elsewhere": the QQ-style notice list.
 *
 * One entry per Session, carrying a phase: `running` while it is thinking, `waiting` while it asks
 * the reader something, `done` once it has answered. The entry follows the Session's state and is
 * removed when the reader opens that conversation. Pure helpers, so the queue rules are testable
 * without a browser.
 */

/** Put a notice at the front, replacing an older one for the same Session. */
export function noteFinished(list, notice, limit = 20) {
  const source = Array.isArray(list) ? list : [];
  if (notice === null || notice === undefined || typeof notice.sessionId !== 'string') return source;
  const rest = source.filter((entry) => entry?.sessionId !== notice.sessionId);
  return [{ ...notice, at: notice.at ?? Date.now() }, ...rest].slice(0, limit);
}

/** Remove the notice for one Session — the reader has seen it. */
export function dismissNotice(list, sessionId) {
  return (Array.isArray(list) ? list : []).filter((entry) => entry?.sessionId !== sessionId);
}

/**
 * Order the notices by how much they need the reader: an unread finished notice first (it still
 * has an answer nobody has looked at), then a conversation waiting for an answer, then a finished
 * one already read, then one still thinking. Within a group the newest stays on top.
 */
const PHASE_RANK = { waiting: 0, done: 1, running: 2 };
const isUnread = (notice) => notice?.phase === 'done' && notice?.read !== true;
export function attentionOrder(list) {
  return [...(Array.isArray(list) ? list : [])].sort((a, b) => {
    const unreadRank = (isUnread(a) ? 0 : 1) - (isUnread(b) ? 0 : 1);
    if (unreadRank !== 0) return unreadRank;
    const rank = (PHASE_RANK[a?.phase] ?? 1) - (PHASE_RANK[b?.phase] ?? 1);
    return rank !== 0 ? rank : 0;
  });
}

/** The notice a jump should take: the one needing an answer first. */
export function nextNotice(list) {
  return attentionOrder(list)[0] ?? null;
}
