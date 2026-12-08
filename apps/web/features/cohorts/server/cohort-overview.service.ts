import 'server-only';

/**
 * Cómo va cada cohorte, para la lista `/cohortes` (7/12): el avance medio, cuántos están en
 * riesgo y cuántos deben una cuota. Mismas reglas que `/cohortes/[id]/avance` (media de
 * completados con evidencia sobre asignados, todas las matrículas salvo las de prueba) y que
 * `/cartera`. Dos consultas para todas las cohortes de la lista, no una por cohorte.
 */

import { evidenceProgress } from '@colombia-estudia/domain';
import { createTenantClient } from '@/lib/db/tenant';
import { listBilling } from '@/features/billing/server/billing.service';
import { progressByEnrollment } from './progress.service';

interface CohortOverview {
  /** Avance medio, 0–100; nulo si no se pidió o no hay matrículas. */
  average: number | null;
  /** Matrículas en riesgo; nulo si no se pidió. */
  atRisk: number | null;
  /** Matrículas con cuota vencida; nulo si no se pidió. */
  overdue: number | null;
}

export async function cohortOverviews({
  institutionId,
  cohortIds,
  progress,
  billing,
  now = new Date(),
}: {
  institutionId: string;
  cohortIds: string[];
  /** Quien mira tiene `progress.read.cohort`. */
  progress: boolean;
  /** Quien mira tiene `billing.manage`. */
  billing: boolean;
  now?: Date;
}): Promise<Map<string, CohortOverview>> {
  const out = new Map<string, CohortOverview>(
    cohortIds.map((id) => [id, { average: null, atRisk: null, overdue: null }])
  );
  if (cohortIds.length === 0 || (!progress && !billing)) return out;
  const db = createTenantClient(institutionId);

  const [enrollments, accounts] = await Promise.all([
    progress
      ? db.enrollment.findMany({
          where: { cohortId: { in: cohortIds }, isPreview: false },
          select: { id: true, cohortId: true },
        })
      : [],
    billing
      ? listBilling({
          institutionId,
          filters: { cohortId: null, partnerId: null, status: null, q: '' },
          now,
        })
      : null,
  ]);

  if (progress) {
    const rows = await progressByEnrollment({
      institutionId,
      enrollmentIds: enrollments.map((e) => e.id),
      now,
    });
    for (const id of cohortIds) {
      const own = enrollments.flatMap((e) => (e.cohortId === id ? [rows.get(e.id)] : []));
      const entries = own.filter((r): r is NonNullable<typeof r> => r !== undefined);
      out.get(id)!.average =
        entries.length === 0
          ? null
          : Math.round(
              evidenceProgress({
                perEnrollment: entries.map((r) => ({
                  completed: r.evidenceCompleted,
                  assigned: r.assigned,
                })),
              }).cohortAverage * 100
            );
      out.get(id)!.atRisk = entries.filter((r) => r.atRisk).length;
    }
  }

  if (accounts) {
    for (const id of cohortIds) {
      out.get(id)!.overdue = accounts.filter(
        (a) => a.cohortId === id && a.status === 'OVERDUE'
      ).length;
    }
  }
  return out;
}
