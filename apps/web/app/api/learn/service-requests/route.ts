/**
 * GET /api/learn/service-requests — los trámites propios (15/12, para la app).
 * POST /api/learn/service-requests — la persona pide un trámite con pago (14/12): certificado de
 * estudios (`documentPlace`, `reason`) o derechos de grado. Si ya tiene uno abierto del mismo tipo,
 * lo devuelve. SSOT: features/requests/server/service-requests.service.ts.
 */
import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { APIError } from '@/lib/core/errors';
import {
  createServiceRequest,
  listMyServiceRequests,
} from '@/features/requests/server/service-requests.service';

const schema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('STUDY_CERTIFICATE'),
    documentPlace: z.string().trim().min(2).max(120),
    reason: z.string().trim().min(3).max(500),
  }),
  z.object({ kind: z.literal('GRADUATION') }),
]);
type Input = z.infer<typeof schema>;

/** GET: los propios, para la app (15/12), que solo los consulta: pedir y pagar, en la web. */
export const GET = apiHandler({ capability: 'score.read.own' })(async () => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return listMyServiceRequests({ institutionId: ctx.institution.id, personId: ctx.person.id });
});

export const POST = apiHandler<Input>({ schema, capability: 'score.read.own' })(async (
  _req,
  _routeCtx,
  input
) => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return createServiceRequest({
    institutionId: ctx.institution.id,
    actorId: ctx.person.id,
    personId: ctx.person.id,
    kind: input.kind,
    details:
      input.kind === 'STUDY_CERTIFICATE'
        ? { documentPlace: input.documentPlace, reason: input.reason }
        : {},
  });
});
