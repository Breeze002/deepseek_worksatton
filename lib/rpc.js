/**
 * Typert Remote descriptors for the `sessionCards` namespace. Each method declares a strict
 * codec, so both ends reject a payload that does not match the shared shape in `model.js`.
 */
import { z } from 'zod';
import { commandSchema, id, optionsSchema, snapshotSchema, uiStatePatchSchema, uiStateSchema } from './model.js';

const codec = (name, create) => ({ mode: 'strict', typeSymbol: `dsh-session-cards#${name}`, create });

function method(name, input, result = snapshotSchema) {
  const value = codec(`${name}Input`, () => input);
  return {
    service: 'sessionCards',
    invocation: { kind: 'direct' },
    parameters: [{ name: 'request', source: 'json', codec: value, strictCodec: value }],
    cancellation: { parameter: 'signal' },
    result: codec(`${name}Result`, () => result),
  };
}

/**
 * Wire shape for a note. Deliberately a flat object rather than the semantic union in model.js:
 * the boundary codec does not accept a discriminated union nested inside an object, while the Host
 * still validates the real shape with noteSchema before storing.
 */
const noteWireBlockSchema = z.object({
  id: z.string().min(1).max(160),
  type: z.enum(['text', 'image']),
  text: z.string().max(20000).optional(),
  dataUrl: z.string().max(6000000).optional(),
  name: z.string().max(200).optional(),
}).strict();
const noteWireSchema = z.object({
  blocks: z.array(noteWireBlockSchema).max(200),
  updatedAt: z.number().int().nonnegative().optional(),
}).strict();

export const methods = {
  options: method('options', z.object({}).strict(), optionsSchema),
  snapshot: method('snapshot', z.object({}).strict()),
  watch: method('watch', z.object({ revision: z.number().int().nonnegative() }).strict()),
  execute: method('execute', commandSchema),
  chatSession: method('chatSession', z.object({ groupId: id }).strict(), z.string().min(1).max(160)),
  uiState: method('uiState', z.object({}).strict(), uiStateSchema),
  setUiState: method('setUiState', uiStatePatchSchema, uiStateSchema),
  takeClearPlan: method('takeClearPlan', z.object({}).strict(), z.object({
    plan: z.object({
      source: z.string().min(1),
      workspaceId: z.string().min(1).nullable(),
      preset: z.string().min(1).nullable(),
      model: z.object({
        provider: z.string().min(1),
        model: z.string().min(1),
        reasoningEffort: z.string().min(1).optional(),
      }).strict().nullable(),
    }).strict().nullable(),
  })),
  applyClearModel: method('applyClearModel', z.object({ sessionId: z.string().min(1) }).strict(), z.object({
    applied: z.boolean(),
  })),
  noteGet: method('noteGet', z.object({ sessionId: z.string().min(1).max(160) }).strict(), z.object({
    note: noteWireSchema.nullable(),
  })),
  noteSave: method('noteSave', z.object({
    sessionId: z.string().min(1).max(160),
    note: noteWireSchema,
  }).strict(), z.object({
    saved: z.boolean(),
    updatedAt: z.number().int().nonnegative(),
    error: z.string().optional(),
  })),
  bundleBlank: method('bundleBlank', z.object({ sessionId: z.string().min(1), cwd: z.string().min(1).optional() }).strict(), z.object({
    sessionId: z.string().min(1).optional(),
    error: z.string().min(1).optional(),
  })),
  finishClear: method('finishClear', z.object({}).strict(), z.object({
    archived: z.boolean(),
  })),
  btwCleanup: method('btwCleanup', z.object({}).strict(), z.object({
    removed: z.number().int().min(0),
    bytes: z.number().int().min(0),
  }).strict()),
  btw: method('btw', z.object({
    sessionId: z.string().trim().min(1).max(160),
    question: z.string().trim().min(1).max(2000),
    history: z.array(z.object({
      question: z.string().max(2000),
      answer: z.string().max(20000),
    }).strict()).max(20).optional(),
  }).strict(), z.object({ answer: z.string().max(20000), childId: z.string().max(160) }).strict()),
  btwMerge: method('btwMerge', z.object({
    sessionId: z.string().trim().min(1).max(160),
    turns: z.array(z.object({
      question: z.string().max(2000),
      answer: z.string().max(20000),
    }).strict()).min(1).max(20),
  }).strict(), z.object({ accepted: z.literal(true) }).strict()),
};

export const packageName = 'dsh-session-cards';

export const remoteInfo = {
  package: packageName,
  descriptors: Object.entries(methods).map(([name, definition]) => ({
    ...definition,
    id: `${packageName}#sessionCards/${name}`,
    namespace: 'sessionCards',
    method: name,
    parameters: definition.parameters.map((parameter) => ({ ...parameter, wire: parameter.name })),
  })),
};
