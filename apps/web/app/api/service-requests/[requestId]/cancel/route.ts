/**
 * POST /api/service-requests/[requestId]/cancel — cancelar un trámite y anular su cuota (body `{ reason }`) (14/12). `cohort.manage`.
 * SSOT: reference/02-api/endpoints.md (Operación).
 */
import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import { cancelServiceRequest } from '@/features/requests/server/service-requests.service';

const schema = z.object({ reason: z.string().trim().min(3).max(300) });
type Input = z.infer<typeof schema>;

export const POST = apiHandler<Input>({ schema, capability: 'cohort.manage' })(async (
  _req,
  ctx,
  input
) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return cancelServiceRequest({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    requestId: await routeParam(ctx.params, 'requestId'),
    reason: input.reason,
  });
});
