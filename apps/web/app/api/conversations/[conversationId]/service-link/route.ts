/**
 * POST /api/conversations/[conversationId]/service-link — el link de Bold de un trámite de la
 * persona enlazada (14/12). Body `{ requestId, delivery }`: `chat` lo deja en WhatsApp (24 h),
 * `email` lo envía Bold. Solo quien tomó el chat. `billing.manage`.
 * SSOT: reference/02-api/endpoints.md (Operación).
 */
import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import { sendServiceLink } from '@/features/messaging/server/conversations.service';

const schema = z.object({ requestId: z.string().cuid(), delivery: z.enum(['email', 'chat']) });
type Input = z.infer<typeof schema>;

export const POST = apiHandler<Input>({ schema, capability: 'billing.manage' })(async (
  req,
  ctx,
  input
) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return sendServiceLink({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    conversationId: await routeParam(ctx.params, 'conversationId'),
    requestId: input.requestId,
    delivery: input.delivery,
    origin: req.nextUrl.origin,
  });
});
