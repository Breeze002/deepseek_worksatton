/**
 * The handoff for `/clear`.
 *
 * The Host can create the blank Session and archive the old one, but only the Client can move the
 * view. The created identity therefore waits here until the Client asks for it once.
 */
export function createClearRegistry() {
  let pending = null;
  let source = null;
  let model = null;
  return {
    /** Record the blank Session the next Client lookup should open. */
    note(value) {
      if (value === undefined || value === null) {
        pending = null;
        return;
      }
      if (typeof value === 'object') {
        pending = value;
        model = value.model ?? null;
        return;
      }
      pending = String(value);
    },
    /** Read and forget: one `/clear` moves the view once. */
    take() {
      const value = pending;
      pending = null;
      return value;
    },
    peek() {
      return pending;
    },
    /** Remember which Session this clear replaces, so the Client can archive it afterwards. */
    source(sessionId) {
      source = sessionId === undefined || sessionId === null ? null : String(sessionId);
    },
    /** Read and forget the model the replace should keep. */
    takeModel() {
      const value = model;
      model = null;
      return value;
    },
    /** Read and forget the replaced Session. */
    takeSource() {
      const value = source;
      source = null;
      return value;
    },
  };
}

/**
 * Decide and perform one `/clear`.
 *
 * Split from the command registration so the decisions — reject arguments, refuse without a Session,
 * archive the old one, remember the new one — are testable without a Host.
 *
 * @param request.rawInput - text typed after the command name; `/clear` takes none.
 * @param request.sessionId - the Session being cleared.
 * @param request.cwd - its directory, so the blank Session lands in the same workspace.
 * @param request.controller - `sessionController` (needs `create`).
 * @param request.registry - `workspaceRegistry` (needs `archiveSession`), optional.
 * @param request.cleared - the handoff the Client reads.
 * @param request.log - diagnostics sink, optional.
 */
/** Reject a malformed `/clear`; `null` means the command may proceed. */
export function decideClear({ rawInput }) {
  if (String(rawInput ?? '').trim().length > 0) return { kind: 'error', text: '/clear 不接受参数' };
  return null;
}

/**
 * Which board commands carry a cleared member over to its new Session.
 *
 * `/clear` runs inside a member Session like any other, but the blank Session it opens is an
 * ordinary one. The member keeps its place on the board by adding the new Session under the same
 * alias and then dropping the old record — the old Session is archived afterwards.
 *
 * @param groups - board groups as the Client holds them.
 * @param sourceSessionId - the Session being replaced.
 * @param newSessionId - the blank Session that replaced it.
 * @returns the commands to run, or null when the Session is not a member.
 */
export function membershipTransfer(groups, sourceSessionId, newSessionId) {
  for (const group of Array.isArray(groups) ? groups : []) {
    if (group?.chatSessionId === sourceSessionId) return { kind: 'chat' };
    const member = (group?.members ?? []).find((candidate) => candidate?.sessionId === sourceSessionId);
    if (member === undefined) continue;
    return {
      kind: 'transfer',
      groupId: group.id,
      alias: member.alias,
      oldMemberId: member.id,
      newSessionId,
    };
  }
  return null;
}
