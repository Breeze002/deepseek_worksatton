/**
 * Bundled members: two conversations of one group that share a single row and a single shortcut.
 *
 * The relation lives in this plugin's own UI state (`bundles`), never in the board snapshot: the
 * snapshot schema is strict and older builds would refuse a document that carries new fields.
 * Every helper here is pure so the pairing rules stay testable without a browser.
 */

/** All bundles that mention this member, if any. */
export function bundleForMember(bundles, groupId, memberId) {
  for (const bundle of Array.isArray(bundles) ? bundles : []) {
    if (bundle?.groupId !== groupId) continue;
    if ((bundle.ids ?? []).includes(memberId)) return bundle;
  }
  return null;
}

/** The other member of this member's bundle, or null. */
export function partnerOf(bundles, groupId, memberId) {
  const bundle = bundleForMember(bundles, groupId, memberId);
  if (bundle === null) return null;
  return (bundle.ids ?? []).find((id) => id !== memberId) ?? null;
}

/** Every other member of this member's bundle, in bundle order. */
export function partnersOf(bundles, groupId, memberId) {
  const bundle = bundleForMember(bundles, groupId, memberId);
  if (bundle === null) return [];
  return (bundle.ids ?? []).filter((id) => id !== memberId);
}

/** The bundle a Session belongs to, whichever side of it the Session is on. */
export function bundleForSession(bundles, members, sessionId) {
  const member = (Array.isArray(members) ? members : []).find((candidate) => candidate?.sessionId === sessionId);
  if (member === undefined) return null;
  return bundleForMember(bundles, member.groupId, member.id);
}

/**
 * The rows a group shows: one per member, except that the second member of a bundle is folded into
 * the first, which carries the pair. Order follows the group's own member order.
 *
 * @returns `[{ member, partner }]`, `partner` being null for an unpaired member.
 */
/** The other members of this member's bundle, in the order the Alt+arrows will visit them. */
export function partnersInCycle(bundles, groupId, memberId) {
  const bundle = bundleForMember(bundles, groupId, memberId);
  const ids = Array.isArray(bundle?.ids) ? bundle.ids : [];
  const at = ids.indexOf(memberId);
  if (at < 0) return [];
  return [...ids.slice(at + 1), ...ids.slice(0, at)];
}

export function displayRows(group, bundles) {
  const members = Array.isArray(group?.members) ? group.members : [];
  const folded = new Set();
  const rows = [];
  for (const member of members) {
    if (folded.has(member.id)) continue;
    const partners = partnersInCycle(bundles, group.id, member.id)
      .map((id) => members.find((candidate) => candidate.id === id) ?? null)
      .filter((candidate) => candidate !== null);
    for (const partner of partners) folded.add(partner.id);
    rows.push({ member, partner: partners[0] ?? null, partners });
  }
  return rows;
}

/** `A + B` for a paired row, the member's own alias otherwise. */
export function rowAlias(row) {
  const partners = row.partners ?? (row.partner === null || row.partner === undefined ? [] : [row.partner]);
  if (partners.length === 0) return row.member.alias;
  return [row.member.alias, ...partners.map((partner) => partner.alias)].join(' + ');
}

/** Add a pair, replacing whatever either member was bundled with before. */
export function withBundle(bundles, groupId, firstId, secondId) {
  return addToBundle(bundles, groupId, firstId, secondId);
}

/**
 * Put two members in one bundle, merging whatever either of them was bundled with before.
 *
 * Bundles are lists, not pairs: adding a third member keeps the first two and appends it.
 */
export function addToBundle(bundles, groupId, firstId, secondId) {
  const ids = [];
  const kept = (Array.isArray(bundles) ? bundles : []).filter((bundle) => {
    if (bundle?.groupId !== groupId) return true;
    const touches = (bundle.ids ?? []).includes(firstId) || (bundle.ids ?? []).includes(secondId);
    if (touches !== true) return true;
    for (const id of bundle.ids ?? []) if (ids.includes(id) !== true) ids.push(id);
    return false;
  });
  for (const id of [firstId, secondId]) if (ids.includes(id) !== true) ids.push(id);
  if (ids.length < 2) return Array.isArray(bundles) ? bundles : [];
  return [...kept, { groupId, ids: ids.slice(0, 8) }];
}

/** The next/previous member of this Session's bundle, cycling, ready to open. */
export function nextInBundle(bundles, groupId, members, sessionId, step) {
  const list = Array.isArray(members) ? members : [];
  const self = list.find((member) => member?.sessionId === sessionId);
  if (self === undefined) return null;
  const bundle = bundleForMember(bundles, groupId, self.id);
  if (bundle === null) return null;
  const ids = bundle.ids ?? [];
  const at = ids.indexOf(self.id);
  if (at < 0 || ids.length < 2) return null;
  const nextId = ids[(at + (step < 0 ? -1 : 1) + ids.length) % ids.length];
  const other = list.find((member) => member.id === nextId);
  return other === undefined ? null : { id: other.id, sessionId: other.sessionId, alias: other.alias };
}

/** Put the bundle's ids in the given order (the bundle holding exactly these ids). */
export function reorderBundle(bundles, groupId, ids) {
  const list = Array.isArray(bundles) ? bundles : [];
  const wanted = Array.isArray(ids) ? ids : [];
  let changed = false;
  const next = list.map((bundle) => {
    if (bundle?.groupId !== groupId) return bundle;
    const current = Array.isArray(bundle.ids) ? bundle.ids : [];
    if (current.length !== wanted.length) return bundle;
    if (wanted.some((id) => current.includes(id) !== true)) return bundle;
    if (current.every((id, index) => id === wanted[index])) return bundle;
    changed = true;
    return { ...bundle, ids: [...wanted] };
  });
  return changed === true ? next : list;
}

/** Drop the bundle that mentions this member. */
export function withoutBundle(bundles, groupId, memberId) {
  return (Array.isArray(bundles) ? bundles : []).filter((bundle) => {
    if (bundle?.groupId !== groupId) return true;
    return (bundle.ids ?? []).includes(memberId) !== true;
  });
}

/**
 * The Session paired with this one, ready to open: id, sessionId and alias.
 *
 * @returns `{ id, sessionId, alias }` or null when the Session has no partner.
 */
export function partnerSessionOf(bundles, groupId, members, sessionId) {
  const self = (Array.isArray(members) ? members : []).find((member) => member?.sessionId === sessionId);
  if (self === undefined) return null;
  const partner = partnerOf(bundles, groupId, self.id);
  if (partner === null) return null;
  const other = members.find((member) => member.id === partner);
  return other === undefined ? null : { id: other.id, sessionId: other.sessionId, alias: other.alias };
}

/**
 * Swap one member id for another inside a bundle, keeping its place and its partners.
 *
 * `/clear` inside a bundled member replaces that Session; the blank one takes its slot, so the row
 * keeps the same partners instead of dropping out of the bundle.
 */
export function replaceInBundle(bundles, groupId, oldId, newId) {
  const list = Array.isArray(bundles) ? bundles : [];
  if (oldId === newId) return list;
  return list.map((bundle) => {
    if (bundle?.groupId !== groupId) return bundle;
    const ids = bundle.ids ?? [];
    if (ids.includes(oldId) !== true) return bundle;
    const replaced = ids.map((id) => (id === oldId ? newId : id));
    const unique = replaced.filter((id, index) => replaced.indexOf(id) === index);
    return unique.length < 2 ? null : { ...bundle, ids: unique };
  }).filter((bundle) => bundle !== null && (bundle.ids ?? []).length >= 2);
}
