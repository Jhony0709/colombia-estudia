/**
 * POST /api/access-requests/[requestId]/payment-link — el link de Bold para pagar el componente
 * de una solicitud `UNLOCK` abierta (1/12). Body `{ delivery }`: `email` se lo envía Bold a su
 * correo; `chat` lo devuelve para copiarlo. `billing.manage`.
 * SSOT: reference/02-api/endpoints.md (Operación).
 */

import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import { sendRequestPaymentLink } from '@/features/billing/server/component-charge.service';

const schema = z.object({ delivery: z.enum(['email', 'chat']) });
type Input = z.infer<typeof schema>;

export const POST = apiHandler<Input>({ schema, capability: 'billing.manage' })(async (
  req,
  ctx,
  input
) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return sendRequestPaymentLink({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    requestId: await routeParam(ctx.params, 'requestId'),
    delivery: input.delivery,
    origin: req.nextUrl.origin,
  });
});
