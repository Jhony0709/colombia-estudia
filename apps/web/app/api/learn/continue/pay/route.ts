/**
 * POST /api/learn/continue/pay — «Pagar para desbloquear» (17/12): matricula al adulto desde el
 * siguiente componente de su ruta y devuelve `{ url }` de Bold. SSOT: continue.service.ts.
 */

import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { APIError } from '@/lib/core/errors';
import { payToContinue } from '@/features/learn/server/continue.service';

export const POST = apiHandler({ capability: 'score.read.own' })(async (req) => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return payToContinue({
    institutionId: ctx.institution.id,
    personId: ctx.person.id,
    origin: req.nextUrl.origin,
  });
});
