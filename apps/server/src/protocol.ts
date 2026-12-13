import type { ClientMessage, DraftCommand } from '@mlbb/engine';
import { z } from 'zod';

const heroId = z.string().min(1).max(64);
const side = z.enum(['blue', 'red']);

const configPatch = z
  .object({
    banFormat: z.union([z.literal(6), z.literal(10)]),
    pickOrder: z.enum(['alternating', 'snake']),
    turnSeconds: z.number().int(),
    revealSeconds: z.number().int(),
    preparationSeconds: z.number().int(),
    timeoutBehavior: z.enum(['auto', 'wait']),
  })
  .partial()
  .strict();

// Lengths here only cap message size; the engine applies the real limits.
const text = (max: number) => z.string().max(max);

const teamPatch = z
  .object({
    name: text(80),
    tag: text(16),
    coach: text(64),
    logoUrl: text(600),
    players: z.array(text(48)).max(10),
  })
  .partial()
  .strict();

const matchPatch = z
  .object({ title: text(96), stage: text(96), matchLabel: text(96), mapName: text(96) })
  .partial()
  .strict();

export const commandSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('configure'),
      config: configPatch.optional(),
      teams: z.object({ blue: teamPatch.optional(), red: teamPatch.optional() }).strict().optional(),
      match: matchPatch.optional(),
      heroPool: z.array(heroId).max(500).optional(),
    })
    .strict(),
  z.object({ type: z.literal('start') }).strict(),
  z.object({ type: z.literal('select'), heroId }).strict(),
  z.object({ type: z.literal('timeout') }).strict(),
  z.object({ type: z.literal('undo') }).strict(),
  z.object({ type: z.literal('pause') }).strict(),
  z.object({ type: z.literal('resume') }).strict(),
  z
    .object({ type: z.literal('swap'), side, from: z.number().int(), to: z.number().int() })
    .strict(),
  z.object({ type: z.literal('finish') }).strict(),
  z.object({ type: z.literal('reset') }).strict(),
  z.object({ type: z.literal('swapSides') }).strict(),
  z.object({ type: z.literal('nextGame'), winner: side.nullable() }).strict(),
  z.object({ type: z.literal('newSeries') }).strict(),
]);

export const clientMessageSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('join'),
      roomId: z.string().min(1).max(16),
      adminKey: z.string().min(1).max(128).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal('command'),
      requestId: z.string().min(1).max(64),
      command: commandSchema,
    })
    .strict(),
]);

export type ParseResult =
  | { ok: true; message: ClientMessage }
  | { ok: false; error: string };

/** Parses and validates one raw WebSocket message. */
export function parseClientMessage(raw: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Message is not valid JSON.' };
  }
  const result = clientMessageSchema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue && issue.path.length > 0 ? ` at ${issue.path.join('.')}` : '';
    return { ok: false, error: `Invalid message${where}: ${issue?.message ?? 'unknown error'}` };
  }
  const message = result.data;
  if (message.type === 'command') {
    const command: DraftCommand = message.command;
    return { ok: true, message: { type: 'command', requestId: message.requestId, command } };
  }
  return { ok: true, message: { type: 'join', roomId: message.roomId, adminKey: message.adminKey } };
}
