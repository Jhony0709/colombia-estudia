import 'server-only';

/**
 * Publicar opiniones en el sitio (6/12): el estudiante autoriza (en la encuesta, o por escrito y el
 * equipo lo registra) y el equipo elige cuáles salen. Sin autorización ni comentario no se publica.
 * El promedio público sigue contando todas las respuestas (`public-rating.service.ts`).
 */

import { createTenantClient } from '@/lib/db/tenant';
import { APIError } from '@/lib/core/errors';

export const PUBLICATION_ACTIONS = ['consent', 'withdraw', 'publish', 'unpublish'] as const;
export type PublicationAction = (typeof PUBLICATION_ACTIONS)[number];

export interface PublicationState {
  /** ISO */
  publishConsentAt: string | null;
  consentByStaff: boolean;
  /** ISO */
  publishedAt: string | null;
}

type Row = {
  publishConsentAt: Date | null;
  publishConsentById: string | null;
  publishedAt: Date | null;
};

/** Pura: el cambio que pide cada acción, o el motivo por el que no se puede. */
export function nextPublication(
  row: Row & { comment: string | null },
  action: PublicationAction,
  actorId: string,
  now: Date
): Row | string {
  const current: Row = {
    publishConsentAt: row.publishConsentAt,
    publishConsentById: row.publishConsentById,
    publishedAt: row.publishedAt,
  };
  switch (action) {
    case 'consent':
      if (!row.comment) return 'Solo se autoriza una opinión con comentario';
      if (row.publishConsentAt) return current;
      return { ...current, publishConsentAt: now, publishConsentById: actorId };
    case 'withdraw':
      return { publishConsentAt: null, publishConsentById: null, publishedAt: null };
    case 'publish':
      if (!row.comment || !row.publishConsentAt) {
        return 'Sin la autorización del estudiante no se publica';
      }
      return { ...current, publishedAt: row.publishedAt ?? now };
    case 'unpublish':
      return { ...current, publishedAt: null };
  }
}

const state = (row: Row): PublicationState => ({
  publishConsentAt: row.publishConsentAt?.toISOString() ?? null,
  consentByStaff: row.publishConsentById !== null,
  publishedAt: row.publishedAt?.toISOString() ?? null,
});

export async function setFeedbackPublication({
  institutionId,
  cohortId,
  feedbackId,
  actorId,
  action,
  now = new Date(),
}: {
  institutionId: string;
  cohortId: string;
  feedbackId: string;
  actorId: string;
  action: PublicationAction;
  now?: Date;
}): Promise<PublicationState> {
  const db = createTenantClient(institutionId);
  const row = await db.moduleFeedback.findFirst({
    where: { id: feedbackId, enrollment: { cohortId, isPreview: false } },
    select: { comment: true, publishConsentAt: true, publishConsentById: true, publishedAt: true },
  });
  if (!row) throw new APIError('Opinión no encontrada', 'NOT_FOUND');

  const next = nextPublication(row, action, actorId, now);
  if (typeof next === 'string') throw new APIError(next, 'CONFLICT');
  const before = state(row);
  const after = state(next);
  if (JSON.stringify(before) === JSON.stringify(after)) return after;

  await db.$transaction(async (tx) => {
    await tx.moduleFeedback.update({ where: { id: feedbackId }, data: next });
    await tx.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'module_feedback',
        entityId: feedbackId,
        action: `module_feedback.${action}`,
        before: { ...before },
        after: { ...after },
        occurredAt: now,
      },
    });
  });
  return after;
}
