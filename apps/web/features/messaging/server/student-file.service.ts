import 'server-only';

/**
 * Lo que la ficha al lado de un chat dice de la persona enlazada (6/12): su matrícula, el avance
 * y, solo para quien cobra, cómo va su cartera. Sin datos personales: esos están en
 * `/personas/[code]`, que deja rastro al abrirla.
 */

import { createTenantClient } from '@/lib/db/tenant';
import {
  progressByEnrollment,
  type EnrollmentProgress,
} from '@/features/cohorts/server/progress.service';
import { getAccount, type AccountStatus } from '@/features/billing/server/billing.service';
import { mainEnrollmentId } from '@/features/people/server/people.service';
import { entryRouteOf } from '@/features/people/entry-route';

export interface StudentFile {
  /** La matrícula que resume a la persona (la activa más reciente); nula si no tiene. */
  enrollment: {
    id: string;
    cohortId: string;
    cohortCode: string;
    status: 'ACTIVE' | 'COMPLETED' | 'WITHDRAWN';
    progress: EnrollmentProgress | null;
  } | null;
  /** Cuántas matrículas más tiene. */
  more: number;
  /** La cartera de esa matrícula; nula si quien mira no cobra. */
  account: { status: AccountStatus | 'NO_PLAN'; pending: number; overdue: number } | null;
  /** Su ruta por el último grado aprobado (17/12); nula si no lo dijo. */
  route: { lastApprovedGrade: number; startGrade: number; components: number } | null;
}

export async function studentFileOf({
  institutionId,
  personId,
  withAccount,
  now = new Date(),
}: {
  institutionId: string;
  personId: string;
  /** Quien mira tiene `billing.manage`. */
  withAccount: boolean;
  now?: Date;
}): Promise<StudentFile> {
  const db = createTenantClient(institutionId);
  const person = await db.person.findFirst({
    where: { id: personId },
    select: { lastApprovedGrade: true },
  });
  const grade = person?.lastApprovedGrade ?? null;
  const route = grade === null ? null : { lastApprovedGrade: grade, ...entryRouteOf(grade) };
  const enrollments = await db.enrollment.findMany({
    where: { studentId: personId, isPreview: false },
    select: {
      id: true,
      status: true,
      enrolledAt: true,
      cohortId: true,
      cohort: { select: { code: true } },
    },
  });
  const mainId = mainEnrollmentId(enrollments);
  const main = enrollments.find((e) => e.id === mainId);
  if (!main) return { enrollment: null, more: 0, account: null, route };

  const [progress, account] = await Promise.all([
    progressByEnrollment({ institutionId, enrollmentIds: [main.id], now }),
    withAccount ? getAccount({ institutionId, enrollmentId: main.id, now }) : null,
  ]);
  return {
    enrollment: {
      id: main.id,
      cohortId: main.cohortId,
      cohortCode: main.cohort.code,
      status: main.status,
      progress: progress.get(main.id) ?? null,
    },
    more: enrollments.length - 1,
    account: account
      ? {
          status: account.status ?? 'NO_PLAN',
          pending: account.summary.pending,
          overdue: account.summary.overdue,
        }
      : null,
    route,
  };
}
