/**
 * Name matching for the agent-facing group tool. Groups, Sessions and members are addressed by
 * human-readable names (group name, Session title, member alias) with an id as the unambiguous
 * fallback; an ambiguous name never guesses — it reports the candidates.
 */

const folded = (value) => String(value ?? '').trim().toLowerCase();

/** Resolve a non-archived group by id, then exact name, then case-insensitive name. */
export function resolveGroup(groups, ref) {
  const needle = String(ref ?? '').trim();
  if (needle.length === 0) throw new Error('缺少群名或群 ID');
  const active = (Array.isArray(groups) ? groups : []).filter((group) => group?.archived !== true);
  let hits = active.filter((group) => group.id === needle);
  if (hits.length === 0) hits = active.filter((group) => String(group.name ?? '').trim() === needle);
  if (hits.length === 0) hits = active.filter((group) => folded(group.name) === folded(needle));
  if (hits.length === 0) throw new Error(`找不到群「${needle}」`);
  if (hits.length > 1) {
    throw new Error(`有 ${hits.length} 个同名群「${needle}」，请改用群 ID：${hits.map((group) => group.id).join('、')}`);
  }
  return hits[0];
}

/** Resolve a member of a group by Session id or member id, then exact alias, then folded alias. */
export function resolveMember(group, ref) {
  const needle = String(ref ?? '').trim();
  if (needle.length === 0) throw new Error('缺少成员（会话 ID 或当前别名）');
  const members = Array.isArray(group?.members) ? group.members : [];
  let hits = members.filter((member) => member.sessionId === needle || member.id === needle);
  if (hits.length === 0) hits = members.filter((member) => String(member.alias ?? '').trim() === needle);
  if (hits.length === 0) hits = members.filter((member) => folded(member.alias) === folded(needle));
  if (hits.length === 0) throw new Error(`群「${group?.name ?? ''}」里没有叫「${needle}」的成员`);
  if (hits.length > 1) {
    throw new Error(`群「${group?.name ?? ''}」里有 ${hits.length} 个成员都叫「${needle}」，请改用会话 ID：${hits.map((member) => member.sessionId).join('、')}`);
  }
  return hits[0];
}

/**
 * Resolve a Session row by id, then exact title, then folded title. `titles` maps row id → title.
 * Subagent rows are filtered out by the caller (they cannot be group members).
 */
export function resolveSessionRow(rows, ref, titles) {
  const needle = String(ref ?? '').trim();
  if (needle.length === 0) throw new Error('缺少目标会话');
  const usable = Array.isArray(rows) ? rows : [];
  const idOf = (row) => String(row?.sessionId ?? row?.id ?? '');
  let hits = usable.filter((row) => idOf(row) === needle);
  if (hits.length === 0) {
    const titleOf = (row) => String(titles?.get?.(idOf(row)) ?? '').trim();
    hits = usable.filter((row) => titleOf(row).length > 0 && titleOf(row) === needle);
    if (hits.length === 0) hits = usable.filter((row) => titleOf(row).length > 0 && folded(titleOf(row)) === folded(needle));
  }
  if (hits.length === 0) throw new Error(`找不到会话「${needle}」（可用会话 ID 或标题）`);
  if (hits.length > 1) {
    throw new Error(`有 ${hits.length} 个会话都叫「${needle}」，请改用会话 ID：${hits.map(idOf).join('、')}`);
  }
  return hits[0];
}

/** A valid member alias for the add action: the given alias, else the title, else a short id. */
export function aliasForAdd(alias, title, sessionId) {
  const wanted = typeof alias === 'string' ? alias.trim() : '';
  const cleaned = wanted.length > 0 ? wanted : String(title ?? '').trim();
  if (cleaned.length > 0) {
    if (cleaned.length > 32) throw new Error(`别名太长（最多 32 个字符）：「${cleaned.slice(0, 40)}」`);
    return cleaned;
  }
  const short = String(sessionId ?? '').replace(/^session-/, '').slice(0, 8);
  return short.length > 0 ? `member-${short}` : 'member';
}

/**
 * Run one `session_cards_group` action. Kept free of Cordis so the matching and the two flows can
 * be tested head-on: `deps` supplies the board snapshot, the command executor, the Session list
 * and the title lookup; the resolved string is the model-facing result.
 */
export async function runGroupToolAction(args, deps) {
  const action = String(args?.action ?? '');
  if (action !== 'add_member' && action !== 'rename_member' && action !== 'list_groups') {
    throw new Error(`未知 action「${action}」（只支持 add_member / rename_member / list_groups）`);
  }
  if (action === 'list_groups') {
    const active = (Array.isArray(deps.groups()) ? deps.groups() : []).filter((group) => group?.archived !== true);
    const wanted = String(args?.group ?? '').trim();
    const groups = wanted.length > 0 ? [resolveGroup(active, wanted)] : active;
    if (groups.length === 0) return '目前还没有群组';
    const lines = groups.slice(0, 30).map((group) => {
      const members = (group.members ?? []).map((member) => `${member.alias}（${member.sessionId}）`);
      const shown = members.slice(0, 50).join('、');
      const goal = String(group.goal ?? '').trim();
      return `群「${group.name}」（${group.id}）${goal.length > 0 ? ` 目标：${goal}` : ''}\n  成员（${members.length}）：${shown.length > 0 ? shown : '（空）'}`;
    });
    if (groups.length > 30) lines.push(`…另有 ${groups.length - 30} 个群未列出`);
    return lines.join('\n');
  }
  const group = resolveGroup(deps.groups(), args?.group);
  if (action === 'rename_member') {
    const alias = typeof args?.alias === 'string' ? args.alias.trim() : '';
    if (alias.length === 0) throw new Error('改名需要 alias（新别名）');
    if (alias.length > 32) throw new Error('别名太长（最多 32 个字符）');
    const member = resolveMember(group, args?.member);
    const before = member.alias;
    await deps.execute({ commandId: deps.newCommandId(), action: 'renameMember', groupId: group.id, memberId: member.id, alias });
    return `已把群「${group.name}」里的成员「${before}」改名为「${alias}」（${member.sessionId}）`;
  }
  const rows = await deps.listSessions();
  const usable = (Array.isArray(rows) ? rows : []).filter((row) => row?.origin !== 'subagent' && row?.parentId === undefined);
  const titles = new Map();
  for (const row of usable) {
    const id = String(row.sessionId ?? row.id ?? '');
    let title = '';
    try {
      title = String(deps.titleOf ? await deps.titleOf(row) : '').trim();
    } catch {
      title = '';
    }
    titles.set(id, title);
  }
  const row = resolveSessionRow(usable, args?.session, titles);
  const sessionId = String(row.sessionId ?? row.id ?? '');
  const title = titles.get(sessionId) ?? '';
  const alias = aliasForAdd(args?.alias, title, sessionId);
  const existing = (group.members ?? []).find((member) => member.sessionId === sessionId);
  if (existing !== undefined) {
    throw new Error(`该会话已经是群「${group.name}」的成员（别名「${existing.alias}」）`);
  }
  await deps.execute({ commandId: deps.newCommandId(), action: 'addMember', groupId: group.id, member: { sessionId, alias } });
  return `已把「${title.length > 0 ? title : sessionId}」以别名「${alias}」加入群「${group.name}」`;
}
