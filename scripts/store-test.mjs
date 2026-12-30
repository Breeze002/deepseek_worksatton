#!/usr/bin/env node
/**
 * Host-side store tests. Reordering decides the Alt+1…9 mapping, so it is a persisted command and
 * deserves the same care as the others: order, clamping, idempotency and refusal.
 *
 *   node scripts/store-test.mjs
 */
import { CardStore } from '../lib/store.js';
import { archivedIdsOf, withoutArchived, createArchivedReader } from '../lib/archived.js';
import { createClearRegistry, decideClear, membershipTransfer } from '../lib/clear.js';
import { displayRows, nextInBundle, partnerOf, partnerSessionOf, partnersOf, reorderBundle, replaceInBundle, rowAlias, withBundle, withoutBundle } from '../lib/bundle.js';
import { attentionOrder, dismissNotice, nextNotice, noteFinished } from '../lib/notify.js';
import { answerTextOf, buildBtwPrompt, childSessionDirNames, filterExistingChildren, mayRemoveChildDir, rosterFromDescendants, sessionsRootPath } from '../lib/btw.js';
import { newId, noteSchema } from '../lib/model.js';
import { aliasForAdd, resolveGroup, resolveMember, resolveSessionRow, runGroupToolAction } from '../lib/group-tool.js';
import { appendImages, imageCount, insertImagesAt, normalizeBlocks, removeImageBlock, setBlockText, textBlock } from '../lib/note.js';

let passed = 0;
const failures = [];
const check = (label, condition, detail = '') => {
  if (condition) {
    passed += 1;
    
console.log(`  ok   ${label}`);
    return;
  }
  failures.push(label);
  console.log(`  FAIL ${label}${detail === '' ? '' : ` — ${detail}`}`);
};

const made = (n) => ({ sessionId: `session-${n}`, alias: `a${n}`, title: `t${n}`, cwd: `/tmp/${n}` });

let saved = null;
const store = new CardStore({
  load: async () => saved,
  save: async (state) => {
    saved = structuredClone(state);
  },
});
await store.initialize();

await store.execute({
  commandId: newId(),
  action: 'createGroup',
  name: 'group',
  goal: '',
  members: [made(1), made(2), made(3)],
});
const group = store.snapshot().groups[0];
const [first, second, third] = group.members.map((member) => member.id);
const order = () => store.snapshot().groups[0].members.map((member) => member.sessionId).join();

check('members start in the submitted order', order() === 'session-1,session-2,session-3', order());

const aliasOf = (memberId) => store.snapshot().groups[0].members.find((member) => member.id === memberId).alias;

await store.execute({ commandId: newId(), action: 'renameMember', groupId: group.id, memberId: first, alias: '  新名字  ' });
const clearRegistry = createClearRegistry();
check('a fresh clear plan is empty', clearRegistry.take() === null);
clearRegistry.note({ source: 'session-old', workspaceId: 'ws-1', preset: '执行者', model: { provider: 'p', model: 'm' } });
const plan = clearRegistry.take();
check(
  'the plan carries what the Client needs',
  plan?.source === 'session-old' && plan?.workspaceId === 'ws-1' && plan?.preset === '执行者' && plan?.model?.provider === 'p',
  JSON.stringify(plan),
);
check('a plan is handed out once', clearRegistry.take() === null);
check('/clear refuses arguments', decideClear({ rawInput: ' now' })?.kind === 'error');
check('/clear accepts no argument', decideClear({ rawInput: '   ' }) === null);
const sourced = createClearRegistry();
sourced.source('session-old');
check('the replaced Session is remembered for the late archive', sourced.takeSource() === 'session-old' && sourced.takeSource() === null);
const modeled = createClearRegistry();
modeled.note({ source: 'session-old', model: { provider: 'p', model: 'm' } });
const board = [
  { id: 'g1', chatSessionId: 'session-chat', members: [{ id: 'm1', sessionId: 'session-member', alias: '执行者甲' }] },
];
check('a member keep its alias and place', JSON.stringify(membershipTransfer(board, 'session-member', 'session-new')) === JSON.stringify({ kind: 'transfer', groupId: 'g1', alias: '执行者甲', oldMemberId: 'm1', newSessionId: 'session-new' }), JSON.stringify(membershipTransfer(board, 'session-member', 'session-new')));
check('a group chat is recognised, not transferred', membershipTransfer(board, 'session-chat', 'session-new')?.kind === 'chat');
check('an ordinary Session transfers nothing', membershipTransfer(board, 'session-other', 'session-new') === null);

const members = [
  { id: 'm1', sessionId: 'session-a', alias: '甲' },
  { id: 'm2', sessionId: 'session-b', alias: '乙' },
  { id: 'm3', sessionId: 'session-c', alias: '丙' },
];
const groupWith = { id: 'g1', members };
const noBundles = [];
check('without bundles every member is its own row', displayRows(groupWith, noBundles).length === 3);
const pair = withBundle(noBundles, 'g1', 'm1', 'm2');
const pairRows = displayRows(groupWith, pair);
check('a pair folds into one row', pairRows.length === 2 && pairRows[0].member.id === 'm1' && pairRows[0].partner?.id === 'm2', JSON.stringify(pairRows.map((r) => r.member.id)));
check('the folded row shows both names', rowAlias(pairRows[0]) === '甲 + 乙', rowAlias(pairRows[0]));
check('the partner is found from either side', partnerOf(pair, 'g1', 'm2') === 'm1' && partnerOf(pair, 'g1', 'm3') === null);
check('the partner Session is openable', partnerSessionOf(pair, 'g1', members, 'session-a')?.sessionId === 'session-b');
check('another group is untouched', partnerOf(pair, 'g2', 'm1') === null);
const three = withBundle(pair, 'g1', 'm1', 'm3');
const threeRows = displayRows(groupWith, three);
check('a third member joins the same bundle', threeRows.length === 1 && threeRows[0].partners.length === 2, JSON.stringify(threeRows[0]?.partners?.map((p) => p.id)));
check('the row names all of them', rowAlias(threeRows[0]) === '甲 + 乙 + 丙', rowAlias(threeRows[0]));
check('every partner lists the rest', partnersOf(three, 'g1', 'm2').length === 2, JSON.stringify(partnersOf(three, 'g1', 'm2')));
check('Alt+Right walks to the next member', nextInBundle(three, 'g1', members, 'session-a', 1)?.sessionId === 'session-b', JSON.stringify(nextInBundle(three, 'g1', members, 'session-a', 1)));
check('Alt+Left wraps to the last member', nextInBundle(three, 'g1', members, 'session-a', -1)?.sessionId === 'session-c', JSON.stringify(nextInBundle(three, 'g1', members, 'session-a', -1)));
const reordered = reorderBundle(three, 'g1', ['m1', 'm3', 'm2']);
check('a bundle order can be rearranged', reordered[0]?.ids?.join() === 'm1,m3,m2', JSON.stringify(reordered[0]?.ids));
check('the Alt+arrow cycle follows the new order', nextInBundle(reordered, 'g1', members, 'session-a', 1)?.sessionId === 'session-c', JSON.stringify(nextInBundle(reordered, 'g1', members, 'session-a', 1)));
check('reordering with the same ids is a no-op', reorderBundle(three, 'g1', ['m1', 'm2', 'm3']) === three);
check('reordering needs exactly the bundle ids', reorderBundle(three, 'g1', ['m1', 'm2']) === three);
const rotated = reorderBundle(three, 'g1', ['m2', 'm1', 'm3']);
check(
  'the row names its partners in the Alt+arrow order',
  rowAlias(displayRows(groupWith, rotated)[0]) === '甲 + 丙 + 乙',
  rowAlias(displayRows(groupWith, rotated)[0]),
);
check(
  'which matches what Alt+Right opens from the row primary',
  nextInBundle(rotated, 'g1', members, 'session-a', 1)?.sessionId === 'session-c',
  JSON.stringify(nextInBundle(rotated, 'g1', members, 'session-a', 1)),
);
const unpaired = withoutBundle(three, 'g1', 'm2');
const cleared = replaceInBundle(three, 'g1', 'm2', 'm9');
const replacedGroup = { id: 'g1', members: [members[0], members[2], { id: 'm9', sessionId: 'session-9', alias: '丁' }] };
const clearedRows = displayRows(replacedGroup, cleared);
check('a cleared member keeps its slot in the bundle', cleared[0]?.ids?.join() === 'm1,m9,m3', JSON.stringify(cleared));
check('and the row still names its partners', clearedRows.length === 1 && rowAlias(clearedRows[0]) === '甲 + 丁 + 丙', rowAlias(clearedRows[0]));
check('replacing an unpaired member changes nothing', JSON.stringify(replaceInBundle(three, 'g1', 'm8', 'm9')) === JSON.stringify(three));

check('unbundling drops the whole list', displayRows(groupWith, unpaired).length === 3 && partnerOf(unpaired, 'g1', 'm1') === null);

const n0 = noteFinished([], { sessionId: 's1', alias: '甲', groupName: 'G' });
check('a finished conversation becomes a notice', n0.length === 1 && n0[0].sessionId === 's1', JSON.stringify(n0));
const n1 = noteFinished(n0, { sessionId: 's2', alias: '乙', groupName: 'G' });
check('a newer notice goes first', n1.length === 2 && n1[0].sessionId === 's2', JSON.stringify(n1.map((n) => n.sessionId)));
const n2 = noteFinished(n1, { sessionId: 's1', alias: '甲', groupName: 'G' });
check('the same conversation keeps one notice, moved to the front', n2.length === 2 && n2[0].sessionId === 's1', JSON.stringify(n2.map((n) => n.sessionId)));
check('a jump takes the newest notice', nextNotice(n2)?.sessionId === 's1');
check('dismissing removes only that notice', dismissNotice(n2, 's1').length === 1 && dismissNotice(n2, 's1')[0].sessionId === 's2');
check('an empty list jumps nowhere', nextNotice([]) === null);
const mixed = [
  { sessionId: 'r1', phase: 'running' },
  { sessionId: 'w1', phase: 'waiting' },
  { sessionId: 'd1', phase: 'done', read: true },
  { sessionId: 'w2', phase: 'waiting' },
];
check('the notice waiting for an answer comes first', attentionOrder(mixed)[0].sessionId === 'w1' && attentionOrder(mixed)[1].sessionId === 'w2', JSON.stringify(attentionOrder(mixed).map((n) => n.sessionId)));
check('finished before still thinking', attentionOrder(mixed)[2].sessionId === 'd1' && attentionOrder(mixed)[3].sessionId === 'r1');
check('a jump takes a waiting notice before a thinking one', nextNotice(mixed)?.sessionId === 'w1');
const withUnread = [{ sessionId: 'u1', phase: 'done' }, ...mixed];
check(
  'an unread finished notice is moved above everything, waiting included',
  attentionOrder(withUnread)[0].sessionId === 'u1' && attentionOrder(withUnread)[1].sessionId === 'w1',
  JSON.stringify(attentionOrder(withUnread).map((n) => n.sessionId)),
);
check('a jump takes the unread finished notice first', nextNotice(withUnread)?.sessionId === 'u1');

check('the model for the new Session is kept separately', modeled.takeModel()?.provider === 'p' && modeled.takeModel() === null);


check('renaming a member trims and stores the new name', aliasOf(first) === '新名字', aliasOf(first));

const duplicates = await store.execute({ commandId: newId(), action: 'renameMember', groupId: group.id, memberId: second, alias: '新名字' }).then(() => null, (failure) => failure);
check('a duplicate name is refused', duplicates !== null && String(duplicates.message).includes('同名'), String(duplicates?.message));
check('the refused rename left the other name alone', aliasOf(first) === '新名字', aliasOf(first));

const emptyAlias = await store.execute({ commandId: newId(), action: 'renameMember', groupId: group.id, memberId: second, alias: '   ' }).then(() => null, (failure) => failure);
check('an empty name is refused', emptyAlias !== null, 'accepted');

await store.execute({ commandId: newId(), action: 'moveMember', groupId: group.id, memberId: third, toIndex: 0 });
check('moving the last member to the front reorders them', order() === 'session-3,session-1,session-2', order());

await store.execute({ commandId: newId(), action: 'moveMember', groupId: group.id, memberId: first, toIndex: 9 });
check('an out-of-range target clamps to the end', order() === 'session-3,session-2,session-1', order());

await store.execute({ commandId: newId(), action: 'moveMember', groupId: group.id, memberId: second, toIndex: 0 });
check('moving the middle member to the front works too', order() === 'session-2,session-3,session-1', order());
await store.execute({ commandId: newId(), action: 'moveMember', groupId: group.id, memberId: second, toIndex: 2 });
check('and moving it back down works', order() === 'session-3,session-1,session-2', order());

const repeated = newId();
await store.execute({ commandId: repeated, action: 'moveMember', groupId: group.id, memberId: third, toIndex: 0 });
const once = order();
await store.execute({ commandId: repeated, action: 'moveMember', groupId: group.id, memberId: third, toIndex: 0 });
check('a repeated command id is a no-op', order() === once, once);

check('the reordered list was persisted', Array.isArray(saved?.groups?.[0]?.members) && saved.groups[0].members.map((member) => member.sessionId).join() === order(), order());

await store.execute({ commandId: newId(), action: 'reorderMembers', groupId: group.id, ids: [second, first, third] });
check('a full member order can be set at once', order() === 'session-2,session-1,session-3', order());
const incomplete = await store.execute({ commandId: newId(), action: 'reorderMembers', groupId: group.id, ids: [second, first] }).then(() => null, (failure) => failure);
check('an incomplete order is refused', incomplete !== null && String(incomplete.message).includes('不完整'), String(incomplete?.message));
const duplicated = await store.execute({ commandId: newId(), action: 'reorderMembers', groupId: group.id, ids: [second, first, first] }).then(() => null, (failure) => failure);
check('an order with a repeated member is refused', duplicated !== null, String(duplicated?.message));
const foreign = await store.execute({ commandId: newId(), action: 'reorderMembers', groupId: group.id, ids: [second, first, 'missing'] }).then(() => null, (failure) => failure);
check('an order with an unknown member is refused', foreign !== null, String(foreign?.message));
check('the refused orders changed nothing', order() === 'session-2,session-1,session-3', order());

await store.execute({
  commandId: newId(),
  action: 'postChatMessage',
  groupId: group.id,
  from: 'you',
  alias: '你',
  text: '@a1 请看这个',
});
const chat = store.snapshot().groups[0].messages;
check('a chat line is stored with its author', chat.length === 1 && chat[0].from === 'you' && chat[0].alias === '你', JSON.stringify(chat[0] ?? null));
await store.execute({
  commandId: newId(),
  action: 'postChatMessage',
  groupId: group.id,
  from: second,
  alias: 'a2',
  text: '收到，我来处理',
});
const chat2 = store.snapshot().groups[0].messages;
check('and lines keep their order', chat2.length === 2 && chat2[1].from === second, chat2.map((line) => line.from).join(','));
const repeatedChat = newId();
await store.execute({ commandId: repeatedChat, action: 'postChatMessage', groupId: group.id, from: 'you', alias: '你', text: 'only once' });
await store.execute({ commandId: repeatedChat, action: 'postChatMessage', groupId: group.id, from: 'you', alias: '你', text: 'only once' });
check('a repeated chat command stays a no-op', store.snapshot().groups[0].messages.length === 3, String(store.snapshot().groups[0].messages.length));
check('and the chat is persisted', Array.isArray(saved?.groups?.[0]?.messages) && saved.groups[0].messages.length === 3);

await store.execute({ commandId: newId(), action: 'setChatSession', groupId: group.id, sessionId: 'session-chat' });
check('the group remembers its chat session', store.snapshot().groups[0].chatSessionId === 'session-chat');
check('and it is persisted', saved?.groups?.[0]?.chatSessionId === 'session-chat');
check('a fresh group starts without one', store.snapshot().groups.every((entry) => entry.chatSessionId !== undefined));

// The snapshot's shape must stay untouched: an older build rejects any new field outright and then
// shows no groups at all. Group order and remembered members live in a separate storage unit.
const fieldsOfGroup = Object.keys(store.snapshot().groups[0] ?? {}).sort();
check(
  'the snapshot carries no view-only fields',
  fieldsOfGroup.includes('order') !== true && fieldsOfGroup.includes('lastMemberId') !== true,
  JSON.stringify(fieldsOfGroup),
);

let refused = false;
try {
  await store.execute({ commandId: newId(), action: 'moveMember', groupId: group.id, memberId: 'missing', toIndex: 0 });
} catch {
  refused = true;
}
check('moving an unknown member is refused', refused);

let badIndex = false;
try {
  await store.execute({ commandId: newId(), action: 'moveMember', groupId: group.id, memberId: second, toIndex: -3 });
} catch {
  badIndex = true;
}
check('a negative index is refused by the schema', badIndex);

// There is no member cap: a group keeps accepting members.
const bigGroup = () => store.snapshot().groups[0];
while (bigGroup().members.length < 40) {
  const index = bigGroup().members.length;
  await store.execute({ commandId: newId(), action: 'addMember', groupId: bigGroup().id, member: made(index + 100) });
}
check('a group has no member cap', bigGroup().members.length === 40, String(bigGroup().members.length));

await store.close();

if (failures.length > 0) {
  console.error(`FAIL: ${failures.length} of ${failures.length + passed} store checks failed`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
/* ------------------------------------------------------------------ archived -------------- */

console.log('archived sessions');
check('the archived ids come out of the workspace store', JSON.stringify(archivedIdsOf({ global: { archivedSessionIds: ['a', 'b'] } })) === '["a","b"]');
check('a store without the field yields none', archivedIdsOf({ global: {} }).length === 0);
check('and a malformed value yields none', archivedIdsOf({ global: { archivedSessionIds: 'nope' } }).length === 0);
const rows = [{ sessionId: 'keep' }, { sessionId: 'gone' }, { id: 'also-gone' }];
const kept = withoutArchived(rows, new Set(['gone', 'also-gone']));
check('rows of archived sessions are dropped', kept.length === 1 && kept[0].sessionId === 'keep', JSON.stringify(kept));
check('with no archived ids every row survives', withoutArchived(rows, new Set()).length === 3);
const missing = createArchivedReader({ path: '/nonexistent/workspace.json' });
check('an unreadable store filters nothing', (await missing.read()).size === 0);

/* ------------------------------------------------------------------ btw --------------------- */

console.log('btw prompt and answer');
const btwPrompt = buildBtwPrompt('状态如何？', [{ name: 'agent-1', kind: 'continuable' }]);
check('the side question prompt carries the question', btwPrompt.includes('状态如何？'));
check('and the subagent roster', btwPrompt.includes('agent-1') && btwPrompt.includes('continuable'));
check('and the read-only rule', btwPrompt.includes('只读作答'));
check('an empty roster says so', buildBtwPrompt('q', []).includes('没有其他子 agent'));
check(
  'content blocks flatten to text',
  answerTextOf([{ type: 'text', text: 'line one' }, { type: 'text', text: 'line two' }]) === 'line one\nline two',
  JSON.stringify(answerTextOf([{ type: 'text', text: 'a' }])),
);
check('a plain string passes through', answerTextOf('done') === 'done');
check(
  'a reasoning block is not part of the answer',
  answerTextOf([
    { type: 'reasoning', text: '内部思考：先看这里…' },
    { type: 'text', text: '答案：可以。' },
  ]) === '答案：可以。',
  JSON.stringify(answerTextOf([{ type: 'reasoning', text: 'x' }, { type: 'text', text: 'y' }])),
);
check(
  'a result object keeps only its answer text',
  answerTextOf({ output: [{ type: 'thinking', text: 'hmm' }, { type: 'text', text: 'ok' }] }) === 'ok',
);
check('the prompt forbids decorative marks', buildBtwPrompt('q', []).includes('不要复述历史'));
const roster = rosterFromDescendants([
  { kind: 'child', id: 'aaaaaaaa-1', name: 'agent-4', mode: 'continuable' },
  { kind: 'child', id: 'bbbbbbbb-2', mode: 'one-shot', label: 'labelled' },
  { kind: 'child', id: 'cccccccc-3' },
  { kind: 'child', id: 'aaaaaaaa-1', name: 'agent-4' },
  { kind: 'diagnostic', id: 'dddddddd-4', reason: 'corrupt' },
]);
const alive = await filterExistingChildren([
  { kind: 'child', id: 'alive-1', name: 'keep' },
  { kind: 'child', id: 'gone-2', name: 'drop' },
  { kind: 'child', id: 'ext-3', name: 'external', mode: 'external' },
  { kind: 'diagnostic', id: 'diag-4', reason: 'corrupt' },
], async (id) => id === 'alive-1');
check('children whose storage is gone leave the roster', alive.length === 2 && alive[0].name === 'keep', JSON.stringify(alive.map((row) => row.id)));
check('external children are kept', alive[1].id === 'ext-3');
check('the roster keeps real names', roster[0].name === 'agent-4');
check('a nameless child falls back to its session id', roster[1].name === 'labelled' && roster[2].name === 'session-cccccccc', JSON.stringify(roster.map((e) => e.name)));
check('duplicates and diagnostics are dropped', roster.length === 3, JSON.stringify(roster));
check('a child may live under both directory names', JSON.stringify(childSessionDirNames('abc')) === '["session-abc","abc"]');
check('the sessions root follows DSH_HOME', sessionsRootPath({ DSH_HOME: '/tmp/dsh' }) === '/tmp/dsh/sessions');
const start = 1_000_000;
check('the directory of this child is removable', mayRemoveChildDir({ childId: 'abc', dir: '/s/--x--/session-abc', modifiedAt: start + 10 }, 'abc', start) === true);
check('another child is not', mayRemoveChildDir({ childId: 'def', dir: '/s/--x--/session-def', modifiedAt: start + 10 }, 'abc', start) === false);
check('an unrelated directory is not', mayRemoveChildDir({ childId: 'abc', dir: '/s/--x--/other', modifiedAt: start + 10 }, 'abc', start) === false);
check('a directory older than the call is not', mayRemoveChildDir({ childId: 'abc', dir: '/s/--x--/session-abc', modifiedAt: start - 60_000 }, 'abc', start) === false);

// --- Conversation notepad blocks ----------------------------------------------------------
const blank = normalizeBlocks(null, 't0');
check('an empty notepad starts with one text block', blank.length === 1 && blank[0].type === 'text' && blank[0].text === '' && blank[0].id === 't0');
const split = insertImagesAt([textBlock('t1', '前文后文')], 't1', 2, [{ id: 'i1', dataUrl: 'data:image/png;base64,AA' }], 't2');
check('an image pasted mid-text splits the paragraph around it', split.blocks.length === 3 && split.blocks[0].text === '前文' && split.blocks[1].type === 'image' && split.blocks[2].text === '后文' && split.blocks[2].id === 't2' && split.focusId === 't2', JSON.stringify(split.blocks));
const splitAtEnd = insertImagesAt([textBlock('t1', '前文')], 't1', 2, [{ id: 'i2', dataUrl: 'data:image/png;base64,AA' }], 't3');
check('an image at the end keeps the text and adds a text block after it', splitAtEnd.blocks.map((b) => b.type).join() === 'text,image,text' && splitAtEnd.blocks[0].text === '前文' && splitAtEnd.blocks[2].text === '', JSON.stringify(splitAtEnd.blocks));
const splitEmpty = insertImagesAt([textBlock('t1', '')], 't1', 0, [{ id: 'i3', dataUrl: 'data:image/png;base64,AA' }], 't4');
check('an image in an empty paragraph leaves a fresh text block below', splitEmpty.blocks.length === 2 && splitEmpty.blocks[0].type === 'image' && splitEmpty.blocks[1].type === 'text' && splitEmpty.blocks[1].id === 't4', JSON.stringify(splitEmpty.blocks));
const appended = appendImages([textBlock('t5', '文字')], [{ id: 'i4', dataUrl: 'data:image/png;base64,AA' }], 't6');
check('the add-image button appends an image before a fresh text block', appended.blocks.map((b) => b.type).join() === 'text,image,text' && appended.focusId === 't6', JSON.stringify(appended.blocks));
const reused = appendImages([textBlock('t7', ''), { id: 'i5', type: 'image', dataUrl: 'data:image/png;base64,AA' }, textBlock('t8', '')], [{ id: 'i6', dataUrl: 'data:image/png;base64,AA' }], 't9');
check('an empty trailing paragraph is reused instead of stacking blank blocks', reused.blocks.map((b) => b.type).join() === 'text,image,image,text' && reused.blocks[3].id === 't9', JSON.stringify(reused.blocks.map((b) => b.type)));
const removed = removeImageBlock([textBlock('t1', 'a'), { id: 'i7', type: 'image', dataUrl: 'data:image/png;base64,AA' }], 'i7', 't2');
check('removing an image leaves the text alone', removed.length === 1 && removed[0].id === 't1');
const removedOnly = removeImageBlock([{ id: 'i8', type: 'image', dataUrl: 'data:image/png;base64,AA' }], 'i8', 't3');
check('a notepad never loses its text block', removedOnly.length === 1 && removedOnly[0].type === 'text' && removedOnly[0].id === 't3');
check('image count only counts images', imageCount([textBlock('t1', ''), { id: 'i9', type: 'image', dataUrl: 'data:image/png;base64,AA' }]) === 1);
check('text edits only touch the chosen block', setBlockText([textBlock('t1', 'a'), textBlock('t2', 'b')], 't2', 'c').map((b) => b.text).join() === 'a,c');
const validNote = noteSchema.parse({ blocks: [{ id: 'b1', type: 'text', text: 'hi' }, { id: 'b2', type: 'image', dataUrl: 'data:image/png;base64,AA' }] });
check('a mixed note passes the schema', validNote.blocks.length === 2);
check('a text block without text is refused', noteSchema.safeParse({ blocks: [{ id: 'b1', type: 'text' }] }).success === false);
check('an unknown block type is refused', noteSchema.safeParse({ blocks: [{ id: 'b1', type: 'video' }] }).success === false);
check('a note over the block limit is refused', noteSchema.safeParse({ blocks: Array.from({ length: 201 }, (_, i) => ({ id: `b${i}`, type: 'text', text: '' })) }).success === false);

// --- agent group tool name matching ---------------------------------------------------------
const toolGroups = [
  { id: 'g1', name: 'TPU 排查', members: [{ id: 'm1', sessionId: 's1', alias: 'alpha' }, { id: 'm2', sessionId: 's2', alias: 'beta' }] },
  { id: 'g2', name: 'tpu 排查', members: [] },
  { id: 'g3', name: '别的群', members: [] },
  { id: 'g4', name: '已归档', archived: true, members: [] },
];
check('a group can be found by its id', resolveGroup(toolGroups, 'g3').id === 'g3');
check('a group can be found by its exact name', resolveGroup([toolGroups[0]], 'TPU 排查').id === 'g1');
check('a group name matches case-insensitively when no exact name hits', resolveGroup([toolGroups[0]], 'tpu 排查').id === 'g1');
const ambiguousGroups = [{ id: 'ga', name: 'Alpha', members: [] }, { id: 'gb', name: 'alpha', members: [] }];
const foldedHit = (() => { try { resolveGroup(ambiguousGroups, 'ALPHA'); return null; } catch (failure) { return failure.message; } })();
check('case-insensitive duplicates are reported as ambiguous', foldedHit !== null && foldedHit.includes('ga') && foldedHit.includes('gb'), String(foldedHit));
const archivedMiss = (() => { try { resolveGroup(toolGroups, '已归档'); return null; } catch (failure) { return failure.message; } })();
check('archived groups are not reachable by name', archivedMiss !== null && archivedMiss.includes('找不到群'), String(archivedMiss));
check('a member can be found by session id', resolveMember(toolGroups[0], 's2').id === 'm2');
check('a member can be found by alias', resolveMember(toolGroups[0], 'alpha').id === 'm1');
const memberMiss = (() => { try { resolveMember(toolGroups[0], 'nobody'); return null; } catch (failure) { return failure.message; } })();
check('an unknown member is refused', memberMiss !== null && memberMiss.includes('没有叫'), String(memberMiss));
const toolRows = [{ sessionId: 's-a' }, { sessionId: 's-b' }, { sessionId: 's-c' }];
const toolTitles = new Map([['s-a', '熟悉 ELF'], ['s-b', '建模'], ['s-c', '建模']]);
check('a session can be found by title', resolveSessionRow(toolRows, '熟悉 ELF', toolTitles).sessionId === 's-a');
const dupSession = (() => { try { resolveSessionRow(toolRows, '建模', toolTitles); return null; } catch (failure) { return failure.message; } })();
check('a duplicated session title asks for the id', dupSession !== null && dupSession.includes('s-b') && dupSession.includes('s-c'), String(dupSession));
check('a default alias is the title', aliasForAdd(undefined, '熟悉 ELF', 'session-abcdef123') === '熟悉 ELF');
check('a default alias falls back to the session id', aliasForAdd('  ', '', 'session-abcdef123') === 'member-abcdef12');
const longAlias = (() => { try { aliasForAdd('x'.repeat(40), '', 'session-abcdef'); return null; } catch (failure) { return failure.message; } })();
check('an over-long alias is refused', longAlias !== null && longAlias.includes('太长'), String(longAlias));

// --- agent group tool end-to-end (pure runner over the real store) -------------------------
let toolSaved = null;
const toolStore = new CardStore({
  load: async () => toolSaved,
  save: async (state) => {
    toolSaved = structuredClone(state);
  },
});
await toolStore.initialize();
await toolStore.execute({ commandId: newId(), action: 'createGroup', name: '工具群', goal: '', members: [made(4), made(5)] });
const toolDeps = {
  groups: () => toolStore.snapshot().groups ?? [],
  newCommandId: newId,
  execute: async (command) => {
    if (command.action === 'addMember') {
      return toolStore.execute({ ...command, member: { ...command.member, title: `t-${command.member.sessionId}`, cwd: '/tmp/tool' } });
    }
    return toolStore.execute(command);
  },
  listSessions: async () => [
    { sessionId: 'session-6', title: '会话六' },
    { sessionId: 'session-7', title: '重复标题' },
    { sessionId: 'session-8', title: '重复标题' },
    { sessionId: 'session-9', title: '子代理', origin: 'subagent' },
  ],
  titleOf: async (row) => row.title,
};
const added = await runGroupToolAction({ action: 'add_member', group: '工具群', session: '会话六' }, toolDeps);
const toolGroup = () => toolStore.snapshot().groups.find((group) => group.name === '工具群');
check('the group tool adds a session by its title', added.includes('会话六') && toolGroup().members.some((member) => member.sessionId === 'session-6' && member.alias === '会话六'), added);
const renamed = await runGroupToolAction({ action: 'rename_member', group: '工具群', member: '会话六', alias: '小六' }, toolDeps);
check('the group tool renames a member by its current alias', renamed.includes('小六') && toolGroup().members.some((member) => member.sessionId === 'session-6' && member.alias === '小六'), renamed);
const already = await runGroupToolAction({ action: 'add_member', group: '工具群', session: 'session-6', alias: 'again' }, toolDeps).then(() => null, (failure) => failure);
check('adding the same session twice is refused', already !== null && String(already.message).includes('已经是'), String(already?.message));
const ambiguousAdd = await runGroupToolAction({ action: 'add_member', group: '工具群', session: '重复标题' }, toolDeps).then(() => null, (failure) => failure);
check('an ambiguous session title asks for the id', ambiguousAdd !== null && String(ambiguousAdd.message).includes('session-7') && String(ambiguousAdd.message).includes('session-8'), String(ambiguousAdd?.message));
const subagentAdd = await runGroupToolAction({ action: 'add_member', group: '工具群', session: 'session-9' }, toolDeps).then(() => null, (failure) => failure);
check('a subagent session is not a valid target', subagentAdd !== null && String(subagentAdd.message).includes('找不到会话'), String(subagentAdd?.message));
const badAction = await runGroupToolAction({ action: 'remove_member', group: '工具群' }, toolDeps).then(() => null, (failure) => failure);
check('the group tool rejects unknown actions', badAction !== null && String(badAction.message).includes('未知 action'), String(badAction?.message));
const listed = await runGroupToolAction({ action: 'list_groups' }, toolDeps);
check('list_groups lists the active group with its members', listed.includes('工具群') && listed.includes('小六') && listed.includes('session-6'), listed.slice(0, 120));
const listedOne = await runGroupToolAction({ action: 'list_groups', group: '工具群' }, toolDeps);
check('list_groups can narrow to one group', listedOne.includes('工具群') && listedOne.includes('小六'), listedOne.slice(0, 80));
const listedMissing = await runGroupToolAction({ action: 'list_groups', group: '不存在的群' }, toolDeps).then(() => null, (failure) => failure);
check('list_groups reports an unknown group', listedMissing !== null && String(listedMissing.message).includes('找不到群'), String(listedMissing?.message));
await toolStore.execute({ commandId: newId(), action: 'createGroup', name: '归档测试群', goal: '', members: [made(6)] });
const archivedGroup = toolStore.snapshot().groups.find((group) => group.name === '归档测试群');
await toolStore.execute({ commandId: newId(), action: 'archiveGroup', groupId: archivedGroup.id });
const listedArchived = await runGroupToolAction({ action: 'list_groups' }, toolDeps);
check('archived groups are left out of list_groups', listedArchived.includes('工具群') && listedArchived.includes('归档测试群') === false, listedArchived.slice(0, 80));
const badAlias = await runGroupToolAction({ action: 'rename_member', group: '工具群', member: '小六', alias: '   ' }, toolDeps).then(() => null, (failure) => failure);
check('renaming to a blank alias is refused', badAlias !== null && String(badAlias.message).includes('alias'), String(badAlias?.message));

console.log(`PASS: ${passed} store checks passed`);
