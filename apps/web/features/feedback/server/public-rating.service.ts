import 'server-only';

/**
 * La calificación pública del sitio (6/12): el promedio de la encuesta al terminar cada etapa
 * (`ModuleFeedback`, de 1 a 5), sin nombres ni comentarios. Sin vistas de estudiante y solo desde
 * `MIN_PUBLIC_RESPONSES`: con pocas respuestas el promedio no dice nada. Con él, las opiniones que
 * el estudiante autorizó y el equipo eligió (`publishedAt`), firmadas «Nombre I.»; el promedio
 * sigue siendo el de todas las respuestas.
 */

import { createTenantClient } from '@/lib/db/tenant';
import { FEEDBACK_SCORES, type FeedbackScore } from './feedback.service';

export const MIN_PUBLIC_RESPONSES = 10;
export const MAX_PUBLIC_REVIEWS = 6;

export interface PublicReview {
  id: string;
  /** «Laura M.»: el primer nombre y la inicial del apellido, lo que autorizó. */
  author: string;
  moduleName: string;
  text: string;
  /** El promedio de sus notas, con un decimal. */
  rating: number;
  /** ISO: cuándo la escribió. */
  date: string;
}

export interface PublicRating {
  /** De 1 a 5, con un decimal. */
  average: number;
  responses: number;
  scores: Record<FeedbackScore, number | null>;
  reviews: PublicReview[];
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Pura: «Laura Marcela» «Gómez Ruiz» → «Laura G.». */
export function reviewAuthor(givenName: string, familyName: string): string {
  const first = givenName.trim().split(/\s+/)[0] ?? '';
  const initial = familyName.trim().charAt(0).toLocaleUpperCase('es-CO');
  return initial ? `${first} ${initial}.` : first;
}

export async function publicRating(institutionId: string): Promise<PublicRating | null> {
  const db = createTenantClient(institutionId);
  const result = await db.moduleFeedback.aggregate({
    where: { enrollment: { isPreview: false } },
    _avg: { usefulness: true, understanding: true, clarity: true, support: true },
    _count: { _all: true },
  });
  const responses = result._count._all;
  if (responses < MIN_PUBLIC_RESPONSES) return null;
  const scores = Object.fromEntries(
    FEEDBACK_SCORES.map((key) => [key, result._avg[key] === null ? null : round(result._avg[key]!)])
  ) as Record<FeedbackScore, number | null>;
  const present = FEEDBACK_SCORES.map((key) => result._avg[key]).filter(
    (v): v is number => v !== null
  );
  const rows = await db.moduleFeedback.findMany({
    where: {
      publishedAt: { not: null },
      publishConsentAt: { not: null },
      comment: { not: null },
      enrollment: { isPreview: false, student: { anonymizedAt: null } },
    },
    orderBy: { publishedAt: 'desc' },
    take: MAX_PUBLIC_REVIEWS,
    select: {
      id: true,
      comment: true,
      usefulness: true,
      understanding: true,
      clarity: true,
      support: true,
      createdAt: true,
      module: { select: { name: true } },
      enrollment: { select: { student: { select: { givenName: true, familyName: true } } } },
    },
  });
  const reviews = rows.map((row): PublicReview => {
    const notes = FEEDBACK_SCORES.map((key) => row[key]).filter((v): v is number => v !== null);
    return {
      id: row.id,
      author: reviewAuthor(row.enrollment.student.givenName, row.enrollment.student.familyName),
      moduleName: row.module.name,
      text: row.comment ?? '',
      rating: round(notes.reduce((a, b) => a + b, 0) / notes.length),
      date: row.createdAt.toISOString(),
    };
  });
  return {
    average: round(present.reduce((a, b) => a + b, 0) / present.length),
    responses,
    scores,
    reviews,
  };
}
