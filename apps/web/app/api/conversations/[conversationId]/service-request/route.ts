/**
 * POST /api/conversations/[conversationId]/service-request — pedir un trámite a nombre de la
 * persona enlazada (14/12): `{ kind: "STUDY_CERTIFICATE", documentPlace, reason }` o
 * `{ kind: "GRADUATION" }`. Solo quien tomó el chat. `billing.manage`.
 * SSOT: reference/02-api/endpoints.md (Operación).
 */
import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import { requestServiceFromChat } from '@/features/messaging/server/conversations.service';

const schema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('STUDY_CERTIFICATE'),
    documentPlace: z.string().trim().min(2).max(120),
    reason: z.string().trim().min(3).max(500),
  }),
  z.object({ kind: z.literal('GRADUATION') }),
]);
type Input = z.infer<typeof schema>;

export const POST = apiHandler<Input>({ schema, capability: 'billing.manage' })(async (
  _req,
  ctx,
  input
) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return requestServiceFromChat({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    conversationId: await routeParam(ctx.params, 'conversationId'),
    kind: input.kind,
    details:
      input.kind === 'STUDY_CERTIFICATE'
        ? { documentPlace: input.documentPlace, reason: input.reason }
        : {},
  });
});
