/**
 * Host half of the session card board.
 *
 * M2: owns the durable board — a Harness storage KV unit plus one serialized mutation chain —
 * and exposes it to the Client through the Typert Remote namespace `sessionCards`
 * (`options`, `snapshot`, `watch`, `execute`). Task dispatch and member execution state
 * arrive in M3.
 *
 * Boot runs from the constructor as well as from the inherited `Service.init` hook: a linked
 * package installed outside the profile did not receive the init call in this deployment, and
 * `_boot` is idempotent, so whichever path cordis takes, the unit and the namespace are
 * registered exactly once. The `[session-cards]` lines on stderr make that path observable.
 */
import { Service } from '@deepseek-ai/cordis';
import { RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import { realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createClearRegistry, decideClear } from './lib/clear.js';
import { answerTextOf, buildBtwPrompt, buildMergeText, filterExistingChildren, rosterFromDescendants, BTW_TIMEOUT_MS, BTW_TIMEOUT_TEXT, childSessionDirNames, mayRemoveChildDir, sessionsRootPath } from './lib/btw.js';
import { createArchivedReader, withoutArchived } from './lib/archived.js';
import { readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { commandSchema, newId, noteSchema, uiStatePatchSchema, uiStateSchema } from './lib/model.js';
import { remoteInfo } from './lib/rpc.js';
import { CardStore } from './lib/store.js';
import { runGroupToolAction } from './lib/group-tool.js';

/** How long a `watch` call parks before answering with the unchanged revision. */
const WATCH_HEARTBEAT_MS = 20_000;

/** Startup trail for this plugin; harmless in production and decisive when a row is inert. */
function bootLog(line) {
  try {
    process.stderr.write(`[session-cards] ${line}\n`);
  } catch {
    /* a closed stderr must not take the plugin down */
  }
}

/** A Session's display title: the `title` projection snapshot carried by the list hints. */
function sessionTitleOf(row) {
  const value = row?.projections?.values?.title;
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && typeof value.title === 'string') return value.title.trim();
  return '';
}

/** Trailing separators removed, so equal directories compare equal. */
function canonicalPath(path) {
  return path.length > 1 ? path.replace(/[\\/]+$/u, '') : path;
}

/** Last path segment, used when a Workspace has no title. */
function baseName(path) {
  const trimmed = canonicalPath(path);
  const index = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
  return index >= 0 ? trimmed.slice(index + 1) || trimmed : trimmed;
}

bootLog('module evaluated');

// Module scope on purpose: the command handler and the Remote method can be served by different
// Service instances (a half-boot or a reload), and a per-instance registry then hands out null.
const CLEAR_HANDOFF = createClearRegistry();

export default class SessionCardsService extends TypertRemoteService {
  static inject = ['sessionController', 'storage', 'storage.backend.json', 'typert'];

  _store;
  _closed = false;
  _booted = false;
  _bootError;
  _served = new Set();
  /** The blank Session `/clear` created, waiting for the Client to open it once. */
  _cleared = CLEAR_HANDOFF;

  constructor(ctx, config = {}) {
    super(ctx, 'sessionCards');
    this.config = config;
    bootLog('constructed');
    void this._boot().catch((error) => {
      bootLog(`boot failed from constructor: ${error?.message ?? error}`);
    });
  }

  async [Service.init]() {
    bootLog('Service.init invoked');
    await this._boot();
  }

  /**
   * The model this Session will use next, from its own projection.
   *
   * `agent.model.current()` reads the agent's live options, which the command's agent does not carry;
   * the projection is the durable record of what the reader actually chose.
   */
  async _modelOf(sessionId) {
    try {
      const controller = this.ctx.get('sessionController');
      const projections = await controller?.projections?.({ sessionId }, new AbortController().signal);
      const state = projections?.values?.modelSelection;
      const choice = state?.pending ?? state?.next ?? state?.lastUsed ?? null;
      if (choice !== null && choice !== undefined && typeof choice.provider === 'string' && typeof choice.model === 'string') {
        return { provider: choice.provider, model: choice.model, ...(choice.reasoningEffort === undefined ? {} : { reasoningEffort: choice.reasoningEffort }) };
      }
      bootLog(`clear model projection empty: ${JSON.stringify(state ?? null)}`);
    } catch (failure) {
      bootLog(`clear model read failed: ${failure?.message ?? failure}`);
    }
    return null;
  }

  /**
   * The preset this Session runs now.
   *
   * The header keeps the preset it was created with; switching it later only appends
   * `agent-preset/selected` and advances the `agentPreset` projection, so the header would hand the
   * new Session the old preset.
   */
  async _presetOf(sessionId) {
    try {
      const controller = this.ctx.get('sessionController');
      const projections = await controller?.projections?.({ sessionId }, new AbortController().signal);
      const preset = projections?.values?.agentPreset;
      if (typeof preset === 'string' && preset.length > 0) return preset;
    } catch (failure) {
      bootLog(`clear preset read failed: ${failure?.message ?? failure}`);
    }
    return null;
  }

  /** The workspace whose member list holds this Session, if any. */
  _workspaceOf(sessionId) {
    try {
      const workspaces = this.ctx.get('workspaceRegistry')?.list?.() ?? [];
      for (const workspace of workspaces) {
        const ids = workspace?.sessionIds;
        if (Array.isArray(ids) && ids.includes(sessionId)) return String(workspace.id);
        if (ids !== undefined && typeof ids?.[Symbol.iterator] === 'function' && [...ids].includes(sessionId)) {
          return String(workspace.id);
        }
      }
    } catch (failure) {
      bootLog(`clear workspace lookup failed: ${failure?.message ?? failure}`);
    }
    return null;
  }

  /** The agent-facing tool: add a Session to a group, or rename a member's alias. */
  _groupToolDefinition() {
    return {
      name: 'session_cards_group',
      description: 'Manage groups on this Session-cards board. `add_member` adds an existing Session to a group (group = group name or id, session = Session id or title, alias = optional member alias); `rename_member` changes a member alias (group, member = Session id or current alias, alias = new alias); `list_groups` lists the active groups with their goal and members (optionally only one group by name or id). Group names, Session titles and aliases are matched by name; when a name is ambiguous the candidates are returned instead of guessing.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ['add_member', 'rename_member', 'list_groups'], description: 'add_member: 把会话加入群；rename_member: 改群成员别名；list_groups: 列出群组（名称、目标、成员）。' },
          group: { type: 'string', description: '群名或群 ID：add_member / rename_member 必填；list_groups 可省略（省略时列出所有未归档的群，给出时只列这个群）。' },
          session: { type: 'string', description: 'add_member 必填：会话 ID 或会话标题。' },
          member: { type: 'string', description: 'rename_member 必填：该群内的会话 ID 或当前别名。' },
          alias: { type: 'string', description: '成员别名：add_member 可省略（默认用会话标题）；rename_member 必填新名字（最多 32 字）。' },
        },
        required: ['action'],
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: String(value ?? '') }],
      },
      execute: async (args, exec) => this._runGroupTool(args, exec?.signal),
    };
  }

  _registerGroupTool() {
    try {
      this.ctx.inject(['tools'], (scope) => {
        const tools = scope.get?.('tools') ?? scope.tools;
        if (tools?.register === undefined) {
          bootLog('group tool: no tools registry');
          return undefined;
        }
        scope.effect(() => {
          const dispose = tools.register(this._groupToolDefinition());
          bootLog('group tool registered: session_cards_group');
          return () => {
            try {
              dispose?.();
            } catch {
              /* the registry may already be gone on plugin reload */
            }
          };
        }, 'session-cards: group tool');
        return undefined;
      });
    } catch (failure) {
      bootLog(`group tool registration failed: ${failure?.message ?? failure}`);
    }
  }

  /** Run one action of `session_cards_group`; the returned string is what the model reads. */
  async _runGroupTool(args, signal) {
    this._owner();
    const controller = this.ctx.get('sessionController');
    return runGroupToolAction(args, {
      groups: () => this._require().snapshot().groups ?? [],
      newCommandId: newId,
      execute: (command) => this.execute(command, signal),
      listSessions: async () => ((await controller.list({}, signal)).items ?? []),
      titleOf: async (row) => {
        const id = String(row?.sessionId ?? row?.id ?? '');
        let title = '';
        try {
          title = sessionTitleOf(row);
        } catch {
          title = '';
        }
        if (title.length === 0) {
          try {
            title = (await this._titleOf(id, signal)) ?? '';
          } catch {
            title = '';
          }
        }
        return String(title ?? '').trim();
      },
    });
  }

  /**
   * Register `/clear`: a blank Session in the same directory, and the old one archived.
   *
   * Nothing here can delete a Session's own history — the log is append-only and the Host holds it —
   * so "clear" means a fresh context, with the old conversation kept and archived.
   */
  async _registerClearCommand() {
    const commands = this.ctx.get('commands');
    if (commands === undefined || commands === null) {
      bootLog('clear command: no command registry');
      return;
    }
    const dispose = await commands.register({
      name: 'clear',
      description: 'Start a blank conversation and archive this one',
      handler: async (invocation) => {
        const refused = decideClear({ rawInput: invocation?.rawInput });
        if (refused !== null) return refused;
        const sessionId = String(invocation?.agent?.session?.id ?? '');
        if (sessionId.length === 0) return { kind: 'error', text: '找不到当前会话' };
        const model = await this._modelOf(sessionId);
        const preset = (await this._presetOf(sessionId)) ?? invocation?.agent?.session?.header?.agentPreset ?? null;
        const workspaceId = this._workspaceOf(sessionId);
        // The Client builds the blank conversation, with the shell's own creation path. A Session
        // created here and opened by id lands on the shell's draft page instead.
        CLEAR_HANDOFF.note({ source: sessionId, workspaceId, preset, model });
        CLEAR_HANDOFF.source(sessionId);
        bootLog(`clear requested: source=${sessionId} workspace=${workspaceId ?? 'none'} preset=${preset ?? 'none'}`);
        return { kind: 'success', text: '已清空上下文' };
      },
    });
    bootLog('clear command registered');
    this.ctx.effect(() => () => dispose?.(), 'session-cards: clear command');
  }

  async _boot() {
    if (this._booted) {
      if (this._bootError) throw this._bootError;
      return;
    }
    this._booted = true;
    try {
      const storage = this.ctx.get('storage');
      if (!storage) throw new Error('缺少 storage 服务');
      const backend = storage.backend.get(this.config.backend ?? 'json');
      if (!backend?.kv) throw new Error('存储后端不提供 KV unit');
      /**
       * Open a unit, tolerating a hot reload.
       *
       * On a plugin reload the previous instance's disposer can run *after* the new instance boots,
       * so a single open fails with "unit ... is already open" and the plugin half-boots: its typert
       * definitions then look withdrawn to every client. Retrying lets the old handle go first.
       */
      const openUnit = async (name) => {
        let last;
        for (let attempt = 0; attempt < 12; attempt += 1) {
          try {
            return await backend.kv.open({ name, version: 1, tables: [], hasGlobal: true, layout: 'single' });
          } catch (error) {
            last = error;
            const message = error?.message ?? String(error);
            if (message.includes('already open') !== true) throw error;
            bootLog(`unit ${name} still open (attempt ${attempt + 1}), retrying`);
            await new Promise((resolve) => setTimeout(resolve, 250));
          }
        }
        throw last;
      };
      bootLog('opening storage unit session_cards');
      const unit = await openUnit('session_cards');
      // Order and remembered members live apart from the board snapshot, so an older build — whose
      // snapshot schema is strict — keeps working unchanged.
      const uiUnit = await openUnit('session_cards_ui');
      this._uiUnit = uiUnit;
      // Per-conversation notepads live apart so a board reload or an older snapshot never drops them.
      const notesUnit = await openUnit('session_cards_notes');
      this._notesUnit = notesUnit;
      const readUi = async () => {
        try {
          return uiStateSchema.parse((await uiUnit.loadAll()).global ?? {});
        } catch {
          return uiStateSchema.parse({});
        }
      };
      this._readUi = readUi;
      this._writeUi = async (patch) => {
        const next = uiStateSchema.parse({ ...(await readUi()), ...patch });
        await uiUnit.setGlobal(next);
        return next;
      };
      this._store = new CardStore({
        load: async () => (await unit.loadAll()).global,
        save: (value) => unit.setGlobal(value),
      });
      await this._store.initialize();
      bootLog(`store ready: revision ${this._store.revision}, groups ${this._store.snapshot().groups.length}`);
      await this._registerClearCommand();
      this._registerGroupTool();
      const typert = this.ctx.get('typert');
      if (!typert) throw new Error('缺少 typert 服务');
      typert.register({
        package: remoteInfo.package,
        face: 'host',
        schemas: [],
        invocations: remoteInfo.descriptors,
        model: { services: [], events: [], objects: [] },
      });
      bootLog(`typert registered: ${remoteInfo.descriptors.length} descriptors in namespace ${remoteInfo.descriptors[0]?.namespace}`);
      this.ctx.effect(
        () => async () => {
          this._closed = true;
          await this._store?.close();
          await unit.close();
          await uiUnit.close();
          await notesUnit.close();
        },
        'session-cards: durable lifecycle',
      );
    } catch (error) {
      this._bootError = error;
      bootLog(`boot FAILED: ${error?.message ?? error}`);
      throw error;
    }
  }

  /** Report the first successful Remote call per method, so a live Client is observable. */
  _note(method) {
    if (this._served.has(method)) return;
    this._served.add(method);
    bootLog(`remote call served: ${method}`);
  }

  /** The board is owner-only, like every other surface that drives the operator's sessions. */
  _owner() {
    const invocation = this.ctx.invocation;
    if (!invocation) return;
    const { peer } = invocation;
    if (peer.principal?.kind === 'owner') return;
    const connection = this.ctx.get('connection');
    if (!('principal' in peer) && connection?.operator === peer) return;
    throw new RemoteError('gateway/bad-request', '会话卡片仅允许 Host 所有者访问', {});
  }

  _require() {
    if (this._closed || !this._store) throw new Error('会话卡片服务不可用');
    return this._store;
  }

  /** Real top-level sessions that can become members, grouped by owning Workspace. */
  async _sessionGroups(signal) {
    const all = (await this.ctx.get('sessionController').list({}, signal)).items ?? [];
    // A picker must not offer Sessions the Workspace layer has archived; the store is the only place
    // that knows, and a failure there filters nothing rather than hiding rows.
    this._archived ??= createArchivedReader();
    const archived = await this._archived.read();
    const rows = withoutArchived(all, archived);
    if (all.length !== rows.length) bootLog(`pickable sessions: ${rows.length} of ${all.length} (archived hidden)`);
    const registry = this.ctx.get('workspaceRegistry');
    let workspaces = [];
    try {
      workspaces = (await registry?.list?.()) ?? [];
    } catch {
      /* a missing registry only costs the group titles */
    }
    const byPath = new Map();
    for (const workspace of workspaces) {
      const path = workspace?.path ?? workspace?.cwd;
      if (typeof path === 'string' && path.length > 0) byPath.set(canonicalPath(path), workspace);
    }
    const groups = new Map();
    for (const row of rows) {
      if (row.origin === 'subagent' || row.parentId) continue;
      const sessionId = row.sessionId ?? row.id;
      const cwd = typeof row.cwd === 'string' ? row.cwd : '';
      const workspace = cwd ? byPath.get(canonicalPath(cwd)) : undefined;
      const key = workspace ? String(workspace.id ?? workspace.workspaceId ?? canonicalPath(cwd)) : `cwd:${canonicalPath(cwd)}`;
      let group = groups.get(key);
      if (group === undefined) {
        const title = workspace?.title ?? workspace?.name;
        group = {
          id: key,
          title: typeof title === 'string' && title.length > 0 ? title : cwd.length > 0 ? baseName(cwd) : '未归属工作区',
          cwd,
          sessions: [],
        };
        groups.set(key, group);
      }
      group.sessions.push({ sessionId, title: sessionTitleOf(row), cwd });
    }
    return [...groups.values()];
  }

  /** Read one Session's logged title from its projection, when the list hints omit it. */
  async _titleOf(sessionId, signal) {
    try {
      const view = await this.ctx.get('sessionController').projections({ sessionId }, signal);
      const value = view?.values?.title;
      if (typeof value === 'string') return value.trim();
      if (value && typeof value === 'object' && typeof value.title === 'string') return value.title.trim();
    } catch {
      /* an unavailable projection must not block member resolution */
    }
    return '';
  }

  /** Resolve submitted members against the live Session list and freeze their card facts. */
  async _resolveMembers(inputs, signal) {
    const rows = (await this.ctx.get('sessionController').list({}, signal)).items ?? [];
    const resolved = [];
    for (const input of inputs) {
      const row = rows.find((candidate) => (candidate.sessionId ?? candidate.id) === input.sessionId);
      if (!row) throw new Error('会话不存在，或已不在当前 Host 列表中');
      if (row.origin === 'subagent' || row.parentId) throw new Error('子代理会话不能作为群成员');
      const cwd = row.cwd ? await realpath(row.cwd).catch(() => resolve(row.cwd)) : '';
      const title = sessionTitleOf(row) || (await this._titleOf(input.sessionId, signal));
      resolved.push({ sessionId: input.sessionId, alias: input.alias, title, cwd });
    }
    return resolved;
  }

  /** Candidate sessions for the member picker. */
  async options(_request, signal) {
    this._owner();
    this._note('options');
    signal.throwIfAborted();
    return { groups: await this._sessionGroups(signal) };
  }

  /** Current board state. */
  snapshot(_request, signal) {
    this._owner();
    this._note('snapshot');
    signal.throwIfAborted();
    return this._require().snapshot();
  }

  /** Answer on the next committed revision, or after the heartbeat with the current one. */
  async watch(request, signal) {
    this._owner();
    this._note('watch');
    signal.throwIfAborted();
    const store = this._require();
    if (store.revision !== request.revision) return store.snapshot();
    await new Promise((settle, fail) => {
      let done = false;
      const finish = (error) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        unsubscribe();
        signal.removeEventListener('abort', onAbort);
        if (error) fail(error);
        else settle();
      };
      const onAbort = () => finish(signal.reason ?? new Error('aborted'));
      const unsubscribe = store.subscribe(() => finish());
      const timer = setTimeout(() => finish(), WATCH_HEARTBEAT_MS);
      signal.addEventListener('abort', onAbort, { once: true });
      if (signal.aborted) onAbort();
      if (store.revision !== request.revision) finish();
    });
    return this._require().snapshot();
  }

  /** Validate one user operation against live Session facts, then commit it durably. */
  /**
   * The Session hosting one group's chat: created on first use, so the chat is an ordinary
   * conversation the shell itself renders. Returns the Session identity.
   */
  async chatSession(request, signal) {
    this._owner();
    this._note('chatSession');
    signal?.throwIfAborted?.();
    const group = this._require().snapshot().groups.find((candidate) => candidate.id === request.groupId);
    if (group === undefined) throw new RemoteError('gateway/bad-request', '群组不存在', {});
    if (group.chatSessionId !== null && group.chatSessionId !== undefined) return group.chatSessionId;
    const controller = this.ctx.get('sessionController');
    const created = await controller.create({ cwd: group.members[0]?.cwd });
    signal?.throwIfAborted?.();
    try {
      // A name in the session list makes the chat identifiable next to the members.
      await controller.rename({ sessionId: created.sessionId, title: `群聊 · ${group.name}`.slice(0, 80) });
    } catch {
      /* a chat that cannot be renamed is still usable */
    }
    await this._require().execute({
      commandId: newId(),
      action: 'setChatSession',
      groupId: group.id,
      sessionId: created.sessionId,
    });
    return created.sessionId;
  }

  /** The side-question children recorded for later cleanup. */
  async _btwRegistry() {
    if (this._btwReg !== undefined) return this._btwReg;
    const storage = this.ctx.get('storage');
    const backend = storage?.backend?.get?.(this.config.backend ?? 'json');
    if (backend?.kv === undefined) return null;
    let unit;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      try {
        unit = await backend.kv.open({ name: 'session_cards_btw', version: 1, tables: [], hasGlobal: true, layout: 'single' });
        break;
      } catch (error) {
        if (String(error?.message ?? error).includes('already open') !== true) throw error;
        await new Promise((settle) => setTimeout(settle, 250));
      }
    }
    if (unit === undefined) return null;
    const load = async () => {
      try {
        const raw = (await unit.loadAll()).global ?? {};
        return Array.isArray(raw.children) ? raw.children.filter((entry) => typeof entry?.childId === 'string') : [];
      } catch {
        return [];
      }
    };
    let children = await load();
    this._btwReg = {
      list: () => children,
      add: async (childId) => {
        children = [...children.filter((entry) => entry.childId !== childId), { childId, at: Date.now() }];
        await unit.setGlobal({ children });
      },
      keep: async (keep) => {
        children = keep;
        await unit.setGlobal({ children });
      },
    };
    return this._btwReg;
  }

  /**
   * Remove one side question's child storage.
   *
   * Only the directory this call's child wrote is touched, and only when it was modified after the
   * call started. A failure is logged and never fails the answer.
   */
  async _purgeBtwChild(childId, startedAt) {
    const root = sessionsRootPath();
    let slugs = [];
    try {
      slugs = (await readdir(root)).filter((name) => name.startsWith('--'));
    } catch {
      return 0;
    }
    let removed = 0;
    for (const slug of slugs) {
      for (const name of childSessionDirNames(childId)) {
        const dir = join(root, slug, name);
        const file = join(dir, 'session.v4.jsonl.zstd');
        let info;
        try {
          info = await stat(file);
        } catch {
          continue;
        }
        const entry = { childId, dir, modifiedAt: info.mtimeMs };
        if (mayRemoveChildDir(entry, childId, startedAt) !== true) continue;
        try {
          await rm(dir, { recursive: true, force: true });
          removed += info.size;
          bootLog(`btw cleanup: removed ${name} (${info.size} bytes)`);
        } catch (failure) {
          bootLog(`btw cleanup failed for ${name}: ${failure?.message ?? failure}`);
        }
      }
    }
    return removed;
  }

  /** Whether this child still owns a session directory anywhere under the sessions root. */
  async _childDirExists(childId) {
    const root = sessionsRootPath();
    let slugs = [];
    try {
      slugs = (await readdir(root)).filter((name) => name.startsWith('--'));
    } catch {
      return false;
    }
    for (const slug of slugs) {
      for (const name of childSessionDirNames(childId)) {
        try {
          await stat(join(root, slug, name, 'session.v4.jsonl.zstd'));
          return true;
        } catch {
          /* keep looking */
        }
      }
    }
    return false;
  }

  /**
   * Bring one side thread into the main conversation.
   *
   * It is delivered as one ordinary queued user message through the Session Controller, so the main
   * agent reads it on its next turn. There is no API for writing context that the agent reads without
   * a turn, so this is the honest shape of "merge".
   */
  async btwMerge(request, signal) {
    this._owner();
    this._note('btwMerge');
    const startedAt = Date.now();
    const text = buildMergeText(request.turns);
    if (text.length === 0) throw new Error('这条旁路还没有答案，没有可合入的内容');
    const controller = this.ctx.get('sessionController');
    if (typeof controller?.prompt !== 'function') throw new Error('这个 DSH 没有提供会话投递接口');
    const result = await controller.prompt({
      requestId: newId(),
      sessionId: request.sessionId,
      mode: 'queue',
      content: [{ type: 'text', text }],
    }, signal);
    bootLog(`btw merged into ${request.sessionId.slice(0, 12)} (${text.length} chars, ${Math.round((Date.now() - startedAt) / 1000)}s)`);
    return result;
  }

  /** Delete every recorded side-question child that still exists. */
  async btwCleanup() {
    this._owner();
    this._note('btwCleanup');
    const registry = await this._btwRegistry();
    if (registry === null) return { removed: 0, bytes: 0 };
    let removed = 0;
    let bytes = 0;
    const survivors = [];
    for (const entry of registry.list()) {
      const freed = await this._purgeBtwChild(entry.childId, entry.at);
      if (freed > 0) {
        removed += 1;
        bytes += freed;
        continue;
      }
      if (await this._childDirExists(entry.childId)) survivors.push(entry);
    }
    await registry.keep(survivors);
    bootLog(`btw cleanup: removed ${removed}, ${survivors.length} still on disk, ${bytes} bytes freed`);
    return { removed, bytes };
  }

  /**
   * Hand the Client the blank Session `/clear` created, once.
   */
  /**
   * A blank conversation in the same workspace as the given Session, for bundling.
   *
   * Only the identity is created: the Client adds it to the board and pairs it, so nothing opens here
   * (a Host-created blank Session opened by id lands on the shell's draft page).
   */
  /** Read one conversation's notepad; `{ note: null }` when nothing has been written yet. */
  async noteGet(request, signal) {
    this._owner();
    signal?.throwIfAborted?.();
    const sessionId = String(request?.sessionId ?? '');
    if (sessionId.length === 0) return { note: null };
    const all = await this._readNotes();
    const note = all[sessionId];
    if (note === null || note === undefined) return { note: null };
    return { note: { blocks: note.blocks ?? [], updatedAt: note.updatedAt } };
  }

  /** Replace one conversation's notepad. Images are data URLs, already shrunk by the Client. */
  async noteSave(request, signal) {
    this._owner();
    signal?.throwIfAborted?.();
    const sessionId = String(request?.sessionId ?? '');
    if (sessionId.length === 0) return { saved: false, updatedAt: 0, error: 'no-session' };
    try {
      const note = noteSchema.parse(request?.note ?? { blocks: [] });
      const all = await this._readNotes();
      const updatedAt = Date.now();
      all[sessionId] = { blocks: note.blocks, updatedAt };
      await this._writeNotes(all);
      return { saved: true, updatedAt };
    } catch (failure) {
      return { saved: false, updatedAt: 0, error: String(failure?.message ?? failure).slice(0, 160) };
    }
  }

  async _readNotes() {
    const unit = this._notesUnit;
    if (unit === undefined || unit === null) return {};
    const loaded = (await unit.loadAll()).global;
    return loaded !== null && typeof loaded === 'object' && loaded.constructor === Object ? loaded : {};
  }

  async _writeNotes(all) {
    const unit = this._notesUnit;
    if (unit === undefined || unit === null) throw new Error('notes storage is unavailable');
    await unit.setGlobal(all);
  }

  async bundleBlank(request, signal) {
    this._owner();
    const sessionId = String(request?.sessionId ?? '');
    if (sessionId.length === 0) return { error: 'no-session' };
    try {
      const controller = this.ctx.get('sessionController');
      const workspaceId = this._workspaceOf(sessionId);
      const cwd = typeof request?.cwd === 'string' && request.cwd.length > 0 ? request.cwd : null;
      const request2 = workspaceId !== null ? { workspaceId } : cwd !== null ? { cwd } : {};
      const created = await controller.create(request2);
      // The Client pairs the new blank with `addMember` straight after this answer, and a member
      // resolves through `sessionController.list`. A row that has not appeared yet would be
      // refused as "session not found" — wait for it to be listed before answering.
      if (typeof controller.list === 'function') {
        const pause = () => new Promise((done) => setTimeout(done, 100));
        for (let attempt = 0; attempt < 30; attempt += 1) {
          if (signal?.aborted === true) break;
          const rows = ((await Promise.resolve(controller.list({}, signal)).catch(() => null))?.items) ?? [];
          if (rows.some((row) => (row.sessionId ?? row.id) === created.sessionId)) break;
          await pause();
        }
      }
      bootLog(`bundle blank: new ${created.sessionId} for workspace ${workspaceId ?? 'none'} cwd ${cwd ?? 'none'}`);
      return { sessionId: created.sessionId };
    } catch (failure) {
      bootLog(`bundle blank failed: ${failure?.message ?? failure}`);
      return { error: String(failure?.message ?? failure).slice(0, 120) };
    }
  }

  /** Archive the Session a finished `/clear` replaced, once the Client has moved the view. */
  async finishClear() {
    this._owner();
    const source = this._cleared.takeSource();
    if (source === null) return { archived: false };
    try {
      await this.ctx.get('workspaceRegistry')?.archiveSession?.(source);
      bootLog(`clear archived after switch: ${source}`);
      return { archived: true };
    } catch (failure) {
      bootLog(`clear late archive failed: ${failure?.message ?? failure}`);
      return { archived: false };
    }
  }

  async takeClearPlan() {
    this._owner();
    const plan = CLEAR_HANDOFF.take();
    // The Client polls this: a null answer is the common case and must not be logged (60 lines/min
    // of "clear plan read: null" once filled the daemon log). Only a real plan is worth a line.
    if (plan !== null) bootLog(`clear plan taken: ${JSON.stringify(plan)}`);
    return { plan };
  }

  /** Put the replaced Session's model onto the Client-created blank Session. */
  async applyClearModel(request) {
    this._owner();
    const sessionId = String(request?.sessionId ?? '');
    const model = CLEAR_HANDOFF.takeModel();
    if (sessionId.length === 0 || model === null) return { applied: false };
    try {
      await this.ctx.get('sessionController')?.selectModel?.({
        sessionId,
        provider: model.provider,
        model: model.model,
        ...(model.reasoningEffort === undefined ? {} : { reasoningEffort: model.reasoningEffort }),
      });
      return { applied: true };
    } catch (failure) {
      bootLog(`clear model apply failed: ${failure?.message ?? failure}`);
      return { applied: false };
    }
  }

  /**
   * One side question, answered by a fork of that Session.
   *
   * The fork inherits the completed turns and the parent's preset — same context, same capabilities —
   * and `delivery: 'caller'` keeps its answer out of the main session. The child is disposed when the
   * answer is returned, so nothing accumulates.
   */
  async btw(request, signal) {
    this._owner();
    this._note('btw');
    const subagents = this.ctx.get('subagents');
    const agents = this.ctx.get('agents');
    if (typeof subagents?.startActivation !== 'function' || typeof agents?.get !== 'function') {
      throw new Error('这个 DSH 没有提供 subagent 服务');
    }
    const parent = agents.get(request.sessionId);
    if (parent === undefined) throw new Error('这个会话当前不在运行；/btw 需要一个活动的会话');
    let roster = [];
    try {
      const descendants = await subagents.listDescendants(request.sessionId, signal);
      // A cleaned-up side question still has a catalog entry; do not offer names that are gone.
      const reachable = await filterExistingChildren(descendants, (childId) => this._childDirExists(childId));
      roster = rosterFromDescendants(reachable);
    } catch {
      /* the roster is a convenience: answer without it */
    }
    const started = Date.now();
    const controller = new AbortController();
    let timedOut = false;
    const abort = () => controller.abort();
    const timer = setTimeout(() => {
      timedOut = true;
      abort();
    }, BTW_TIMEOUT_MS);
    signal?.addEventListener?.('abort', abort, { once: true });
    bootLog(`btw started (${String(request.question).length} chars${Array.isArray(request.history) && request.history.length > 0 ? `, ${request.history.length} earlier turns` : ''})`);
    try {
      let activation;
      try {
        activation = await subagents.startActivation({
        provider: 'fork',
        label: 'btw',
        prompt: [{ type: 'text', text: buildBtwPrompt(request.question, roster, request.history) }],
        parent,
          signal: controller.signal,
          delivery: 'caller',
        });
      } catch (failure) {
        if (timedOut === true) throw new Error(BTW_TIMEOUT_TEXT);
        throw failure;
      }
      const startedAt = started;
      let answer = '(没有回答)';
      try {
        const result = await activation.result.catch((failure) => {
          throw timedOut === true ? new Error(BTW_TIMEOUT_TEXT) : failure;
        });
        answer = answerTextOf(result) || '(没有回答)';
        bootLog(`btw answered via ${activation.name ?? activation.childId} in ${Math.round((Date.now() - started) / 1000)}s`);
      } finally {
        await Promise.resolve(activation.dispose?.()).catch(() => {});
        // The fork copied this conversation into its own log; remove it once the answer is in hand,
        // so a side question does not leave megabytes behind.
        try {
          const childId = String(activation.childId);
          // Archive first: the Host keeps its session list in memory, so deleting the storage alone
          // leaves the child visible until a restart. Archiving hides it from the normal list now.
          try {
            await this.ctx.get('workspaceRegistry')?.archiveSession?.(childId);
          } catch (archiveFailure) {
            bootLog(`btw archive skipped: ${archiveFailure?.message ?? archiveFailure}`);
          }
          const registry = await this._btwRegistry();
          await registry?.add?.(childId);
          const freed = await this._purgeBtwChild(childId, startedAt);
          if (freed > 0) await registry?.keep?.(registry.list().filter((entry) => entry.childId !== childId));
        } catch (failure) {
          bootLog(`btw cleanup skipped: ${failure?.message ?? failure}`);
        }
      }
      return { answer, childId: String(activation.childId) };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener?.('abort', abort);
    }
  }

  /** The plugin's own UI state: group order and each group's remembered member. */
  async uiState(_request, signal) {
    this._owner();
    this._note('uiState');
    signal?.throwIfAborted?.();
    return this._readUi();
  }

  async setUiState(raw, signal) {
    this._owner();
    this._note('setUiState');
    signal?.throwIfAborted?.();
    return this._writeUi(uiStatePatchSchema.parse(raw ?? {}));
  }

  async execute(raw, signal) {
    this._owner();
    this._note('execute');
    signal.throwIfAborted();
    try {
      const command = commandSchema.parse(raw);
      let normalized = command;
      if (command.action === 'createGroup') {
        normalized = { ...command, members: await this._resolveMembers(command.members, signal) };
      } else if (command.action === 'addMember') {
        const [member] = await this._resolveMembers([command.member], signal);
        normalized = { ...command, member };
      }
      signal.throwIfAborted();
      await this._require().execute(normalized);
      return this._require().snapshot();
    } catch (error) {
      if (error instanceof RemoteError) throw error;
      throw new RemoteError('gateway/bad-request', error instanceof Error ? error.message : String(error), {});
    }
  }
}
