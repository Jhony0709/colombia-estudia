/**
 * Respuestas rápidas propias del equipo (14/12, Cristian): `/atajo` en la caja del chat, junto a
 * las sugeridas del bot (`quick-replies.ts`). Son de la institución: todos responden lo mismo.
 */

import 'server-only';

import { createTenantClient } from '@/lib/db/tenant';
import { isUniqueViolation } from '@/lib/db/errors';
import { APIError } from '@/lib/core/errors';

export interface SavedReplyView {
  id: string;
  shortcut: string;
  title: string;
  body: string;
  /** Botones de respuesta (19/12); vacío sin botones. */
  buttons: string[];
}

interface SavedReplyInput {
  shortcut: string;
  title: string;
  body: string;
  buttons: string[];
}

const SELECT = { id: true, shortcut: true, title: true, body: true, buttons: true } as const;
const TAKEN = 'Ese atajo ya existe';

export async function listSavedReplies(institutionId: string): Promise<SavedReplyView[]> {
  return createTenantClient(institutionId).savedReply.findMany({
    orderBy: { shortcut: 'asc' },
    select: SELECT,
  });
}

const audit = (
  institutionId: string,
  actorId: string,
  entityId: string,
  action: string,
  after: SavedReplyInput | null,
  now: Date
) => ({
  data: {
    institutionId,
    actorId,
    entity: 'saved_reply',
    entityId,
    action,
    after: after ? { ...after } : undefined,
    occurredAt: now,
  },
});

export async function createSavedReply({
  institutionId,
  actorId,
  input,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  input: SavedReplyInput;
  now?: Date;
}): Promise<SavedReplyView> {
  const db = createTenantClient(institutionId);
  try {
    const row = await db.savedReply.create({
      data: { institutionId, ...input, createdById: actorId },
      select: SELECT,
    });
    await db.auditLog.create(audit(institutionId, actorId, row.id, 'created', input, now));
    return row;
  } catch (err) {
    if (isUniqueViolation(err)) throw new APIError(TAKEN, 'CONFLICT');
    throw err;
  }
}

export async function updateSavedReply({
  institutionId,
  actorId,
  replyId,
  input,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  replyId: string;
  input: SavedReplyInput;
  now?: Date;
}): Promise<SavedReplyView> {
  const db = createTenantClient(institutionId);
  const found = await db.savedReply.findFirst({ where: { id: replyId }, select: { id: true } });
  if (!found) throw new APIError('Not found', 'NOT_FOUND');
  try {
    const row = await db.savedReply.update({ where: { id: replyId }, data: input, select: SELECT });
    await db.auditLog.create(audit(institutionId, actorId, replyId, 'updated', input, now));
    return row;
  } catch (err) {
    if (isUniqueViolation(err)) throw new APIError(TAKEN, 'CONFLICT');
    throw err;
  }
}

export async function deleteSavedReply({
  institutionId,
  actorId,
  replyId,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  replyId: string;
  now?: Date;
}): Promise<{ deleted: true }> {
  const db = createTenantClient(institutionId);
  const removed = await db.savedReply.deleteMany({ where: { id: replyId } });
  if (removed.count === 0) throw new APIError('Not found', 'NOT_FOUND');
  await db.auditLog.create(audit(institutionId, actorId, replyId, 'deleted', null, now));
  return { deleted: true };
}
