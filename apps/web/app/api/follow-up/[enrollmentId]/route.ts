/**
 * POST /api/follow-up/[enrollmentId] — escribirle a quien lleva 3 días o más sin estudiar (body
 * `{ channel: 'email' | 'whatsapp' }`) (14/12). `cohort.manage`. Uno por día y por medio.
 * SSOT: reference/02-api/endpoints.md (Operación).
 */
import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import { contactInactiveStudent } from '@/features/people/server/inactivity.service';

const schema = z.object({ channel: z.enum(['email', 'whatsapp']) });
type Input = z.infer<typeof schema>;

export const POST = apiHandler<Input>({ schema, capability: 'cohort.manage' })(async (
  _req,
  ctx,
  input
) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return contactInactiveStudent({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    enrollmentId: await routeParam(ctx.params, 'enrollmentId'),
    channel: input.channel,
  });
});
