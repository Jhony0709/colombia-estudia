/**
 * POST /api/learn/service-requests/[requestId]/pay { delivery? } — el link de Bold de un trámite
 * propio que espera el pago (14/12). Por defecto devuelve la URL; con `email`, Bold lo envía.
 */
import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { APIError } from '@/lib/core/errors';
import { routeParam } from '@/lib/http/admin-input';
import { payServiceRequest } from '@/features/requests/server/service-requests.service';

const schema = z.object({ delivery: z.enum(['redirect', 'email']).optional() });
type Input = z.infer<typeof schema>;

export const POST = apiHandler<Input>({ schema, capability: 'score.read.own' })(async (
  req,
  routeCtx,
  input
) => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  const delivery = input.delivery ?? 'redirect';
  const link = await payServiceRequest({
    institutionId: ctx.institution.id,
    personId: ctx.person.id,
    requestId: await routeParam(routeCtx.params, 'requestId'),
    delivery,
    email: ctx.person.email ?? null,
    origin: req.nextUrl.origin,
  });
  return { ...link, delivery };
});
