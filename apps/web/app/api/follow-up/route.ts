/**
 * GET /api/follow-up — quien lleva 3 días o más sin estudiar, para la app (15/12): lo mismo que
 * `/seguimiento`. `cohort.manage`. SSOT: reference/02-api/endpoints.md (Operación).
 */
import { apiHandler } from '@/lib/http/api-handler';
import { requireInstitutionId } from '@/lib/http/admin-input';
import { listInactiveStudents } from '@/features/people/server/inactivity.service';

export const GET = apiHandler({ capability: 'cohort.manage' })(async (_req, ctx) =>
  listInactiveStudents({ institutionId: requireInstitutionId(ctx.institutionId) })
);
