/**
 * GET /api/me/profile — el Perfil de la app: los datos de quien pregunta y sus matrículas.
 * SSOT: reference/02-api/endpoints.md («GET /api/me/profile», 30/11), 03-ui/movil.md.
 */

import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { APIError } from '@/lib/core/errors';
import { createTenantClient } from '@/lib/db/tenant';

export const GET = apiHandler()(async () => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');

  const db = createTenantClient(ctx.institution.id);
  const [person, enrollments] = await Promise.all([
    db.person.findUniqueOrThrow({
      where: { id: ctx.person.id },
      select: {
        code: true,
        givenName: true,
        familyName: true,
        documentType: true,
        documentNumber: true,
        birthDate: true,
        email: true,
        phone: true,
      },
    }),
    db.enrollment.findMany({
      where: { studentId: ctx.person.id },
      orderBy: { enrolledAt: 'desc' },
      select: {
        id: true,
        status: true,
        accessUntil: true,
        cohort: { select: { name: true, program: { select: { name: true } } } },
      },
    }),
  ]);

  const { documentNumber, birthDate, ...rest } = person;
  return {
    person: {
      ...rest,
      // El número entero no sale del servidor: basta para reconocerlo.
      documentLast4: documentNumber ? documentNumber.slice(-4) : null,
      birthDate: birthDate ? birthDate.toISOString().slice(0, 10) : null,
    },
    enrollments: enrollments.map((e) => ({
      id: e.id,
      programName: e.cohort.program.name,
      cohortName: e.cohort.name,
      status: e.status,
      accessUntil: e.accessUntil.toISOString().slice(0, 10),
    })),
    support: { phone: ctx.institution.supportPhone, email: ctx.institution.supportEmail },
  };
});
