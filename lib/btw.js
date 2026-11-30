/**
 * `/btw`: a side question answered by a fork of the conversation, off the main session.
 *
 * The fork inherits the completed turns and the parent's preset, so it shares the context and the
 * capabilities; `delivery: 'caller'` keeps the answer out of the main session entirely. The prompt
 * below is what keeps it from touching the work in progress.
 */
import { basename, join } from 'node:path';
import { homedir } from 'node:os';

export const MAX_QUESTION_CHARS = 2000;
// A fork loads the whole conversation and then runs a turn; on a long session that is minutes, not
// seconds. Cutting it short surfaced as a bare "aborted" in the overlay.
export const BTW_TIMEOUT_MS = 600000;
export const BTW_TIMEOUT_TEXT = '旁路超过 10 分钟没有完成，已取消';

export function buildBtwPrompt(question, roster, history) {
  const asked = String(question ?? '').trim().slice(0, MAX_QUESTION_CHARS);
  const earlier = (Array.isArray(history) ? history : [])
    .slice(-6)
    .map((turn) => `问：${String(turn?.question ?? '').trim()}\n答：${String(turn?.answer ?? '').trim()}`)
    .join('\n\n');
  const members = (Array.isArray(roster) ? roster : [])
    .slice(0, 40)
    .map((entry) => `- ${String(entry?.name ?? 'agent')}${entry?.kind === undefined ? '' : ` (${entry.kind})`}`)
    .join('\n');
  return [
    '这是一次「顺便一问」（/btw）：主会话的旁路问答。你继承了主会话此前的对话，用来回答一个问题。',
    '',
    '规则：',
    '1. 默认只读作答：不要修改文件、不要提交、不要推进或改变主会话正在做的事。确需工具才能回答时，先说明需要什么，再给出你能确定的部分。',
    '2. 只输出给主会话看的答案本身：先给结论，再给一两句依据。不要写思考过程、不要复述历史、不要用 ✓ ✗ 之类的装饰符号。',
    '3. 如果答案取决于主会话里某个子 agent 的现状，可以用 send_message 联系下面名单里的成员（它们与主会话同树）。',
    '',
    earlier.length > 0 ? `这条旁路之前已经问过：\n${earlier}` : '',
    earlier.length > 0 ? '' : null,
    members.length > 0 ? `主会话现有的子 agent：\n${members}` : '主会话当前没有其他子 agent。',
    '',
    `问题：${asked}`,
  ].filter((line) => line !== null).join('\n');
}

/**
 * Block types that are not the answer. A reasoning/thinking block is part of how the model got there,
 * not what it is reporting, and joining it into the answer is what made the overlay look like a
 * transcript of the model thinking out loud.
 */
const NON_ANSWER_BLOCKS = new Set([
  'reasoning',
  'thinking',
  'redacted-reasoning',
  'reasoning-summary',
  'tool_use',
  'tool_result',
  'tool-call',
  'tool-result',
  'image',
  'file',
]);

/** Flatten the answer's text blocks (or a plain string), leaving reasoning and tool blocks out. */
function flatten(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(flatten).filter((part) => part.length > 0).join('\n');
  if (value !== null && typeof value === 'object') {
    if (typeof value.type === 'string' && NON_ANSWER_BLOCKS.has(value.type.toLowerCase())) return '';
    if (typeof value.text === 'string') return value.text;
    if (value.text !== undefined) return flatten(value.text);
    if (value.content !== undefined) return flatten(value.content);
  }
  return '';
}

/** Pull readable text out of whatever the activation result carries. */
export function answerTextOf(result) {
  const candidate = typeof result === 'string' ? result : result?.output ?? result?.text ?? result?.answer ?? result;
  const text = flatten(candidate).trim();
  return text.length > 0 ? text : typeof candidate === 'object' && candidate !== null ? JSON.stringify(candidate) : '';
}

/** Directory names a Session's storage may use: the prefixed form and the bare id. */
export function childSessionDirNames(childId) {
  return [`session-${childId}`, String(childId)];
}

/** Root of every Session log on this Host. */
export function sessionsRootPath(env = process.env) {
  const home = typeof env.DSH_HOME === 'string' && env.DSH_HOME.length > 0 ? env.DSH_HOME : join(homedir(), '.dsh');
  return join(home, 'sessions');
}

/**
 * Whether a directory may be removed as this call's side-question child.
 *
 * A deletion is irreversible, so it needs to be the directory we created, for this child, written
 * after the call started. Anything else is left alone.
 */
export function mayRemoveChildDir(entry, childId, startedAt) {
  if (entry === undefined || entry === null) return false;
  if (entry.childId !== childId) return false;
  if (typeof entry.dir !== 'string' || entry.dir.length === 0) return false;
  if (childSessionDirNames(childId).includes(basename(entry.dir)) !== true) return false;
  if (typeof entry.modifiedAt !== 'number' || entry.modifiedAt < startedAt - 5000) return false;
  return true;
}

/**
 * Turn one side thread into a single message for the main conversation.
 *
 * Kept as an explicit, quoted record: the main agent should see this is a side conversation that was
 * brought in on purpose, not a message the reader typed into the middle of the work.
 */
export function buildMergeText(turns) {
  const blocks = (Array.isArray(turns) ? turns : [])
    .map((turn, index) => `${index + 1}. 问：${String(turn?.question ?? '').trim()}\n   答：${String(turn?.answer ?? '').trim()}`);
  if (blocks.length === 0) return '';
  return `【旁路问答记录】以下是主会话之外的一次旁路问答，结论如下，供后续参考：\n\n${blocks.join('\n\n')}`;
}

/**
 * Turn catalog rows into the roster the prompt shows.
 *
 * Catalog rows are not guaranteed a name: historical entries may carry only a label, and a branch may
 * come back as a diagnostic row with no identity worth showing. Falling back to one shared placeholder
 * produced duplicates that could not be used to reach anyone, so the id is the fallback.
 */
export function rosterFromDescendants(rows, limit = 40) {
  const seen = new Set();
  const out = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (row?.kind !== 'child') continue;
    const id = String(row.id ?? '');
    if (id.length === 0 || seen.has(id)) continue;
    seen.add(id);
    const named = [row.name, row.label, row.path]
      .find((value) => typeof value === 'string' && value.trim().length > 0);
    out.push({
      name: named === undefined ? `session-${id.slice(0, 8)}` : named.trim(),
      kind: typeof row.mode === 'string' ? row.mode : undefined,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Drop roster rows whose child Session no longer exists.
 *
 * A side question's own storage is deleted after it answers, but the parent's catalog keeps the entry,
 * so the roster would otherwise offer names that cannot be reached. External children keep no local
 * Session and are left alone.
 */
export async function filterExistingChildren(rows, exists) {
  const kept = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (row?.kind !== 'child') continue;
    if (row.mode === 'external') {
      kept.push(row);
      continue;
    }
    const id = String(row.id ?? '');
    if (id.length === 0) continue;
    if (await exists(id) === true) kept.push(row);
  }
  return kept;
}
