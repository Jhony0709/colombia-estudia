/**
 * POST /api/service-requests/[requestId]/deliver — marcar entregado un trámite pagado (14/12). `cohort.manage`.
 * SSOT: reference/02-api/endpoints.md (Operación).
 */
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import { deliverServiceRequest } from '@/features/requests/server/service-requests.service';

export const POST = apiHandler({ capability: 'cohort.manage' })(async (_req, ctx) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return deliverServiceRequest({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    requestId: await routeParam(ctx.params, 'requestId'),
  });
});
