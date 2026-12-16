/**
 * POST /api/conversations/[conversationId]/link — enlazar el chat a la cuenta que tiene ese
 * correo (14/12): `{ email }`. Para quien escribe desde un número que no está en su ficha.
 * `people.manage`. SSOT: reference/02-api/endpoints.md (Operación).
 */
import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import { linkConversationByEmail } from '@/features/messaging/server/conversations.service';

const schema = z.object({ email: z.string().trim().email().max(254) });
type Input = z.infer<typeof schema>;

export const POST = apiHandler<Input>({ schema, capability: 'people.manage' })(async (
  _req,
  ctx,
  input
) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return linkConversationByEmail({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    conversationId: await routeParam(ctx.params, 'conversationId'),
    email: input.email,
  });
});
