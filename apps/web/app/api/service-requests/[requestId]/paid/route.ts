/**
 * POST /api/service-requests/[requestId]/paid — registrar el pago de un trámite sin cuota (menor o aliado) (14/12). `billing.manage`.
 * SSOT: reference/02-api/endpoints.md (Operación).
 */
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import { markServiceRequestPaid } from '@/features/requests/server/service-requests.service';

export const POST = apiHandler({ capability: 'billing.manage' })(async (_req, ctx) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return markServiceRequestPaid({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    requestId: await routeParam(ctx.params, 'requestId'),
  });
});
