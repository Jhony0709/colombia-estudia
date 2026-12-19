/**
 * POST /api/learn/enrollments/[enrollmentId]/modules/[moduleId]/request — el estudiante pide
 * que le habiliten el siguiente componente (6/10). No habilita: deja una solicitud para
 * operación (`requestUnlock`). Con `{ pay: true }` (1/12) devuelve además el link de Bold para
 * pagarlo (`componentCheckout`). SSOT: reference/02-api/endpoints.md (Aprender).
 *
 * GET (18/12, la app): `{ requestedAt }`, si ya lo pidió y sigue sin resolver.
 *
 * Sin capacidad: es la persona sobre su propia matrícula. El servicio la busca con el
 * `personId` de la sesión, así que una matrícula ajena es `NOT_FOUND`.
 */

import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { APIError } from '@/lib/core/errors';
import { routeParam } from '@/lib/http/admin-input';
import { listMyPendingRequests, requestUnlock } from '@/features/requests/server/requests.service';
import { componentCheckout } from '@/features/billing/server/component-charge.service';

export const GET = apiHandler()(async (_req, routeCtx) => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  const enrollmentId = await routeParam(routeCtx.params, 'enrollmentId');
  const moduleId = await routeParam(routeCtx.params, 'moduleId');
  const pending = await listMyPendingRequests({
    institutionId: ctx.institution.id,
    personId: ctx.person.id,
  });
  return { requestedAt: pending.unlock[`${enrollmentId}:${moduleId}`] ?? null };
});

export const POST = apiHandler()(async (req, routeCtx) => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');

  const enrollmentId = await routeParam(routeCtx.params, 'enrollmentId');
  const moduleId = await routeParam(routeCtx.params, 'moduleId');
  // Sin body sigue valiendo: el botón de siempre solo pide.
  const body = (await req.json().catch(() => null)) as { pay?: unknown } | null;
  const opened = await requestUnlock({
    institutionId: ctx.institution.id,
    personId: ctx.person.id,
    enrollmentId,
    moduleId,
  });
  if (body?.pay !== true) return { requestedAt: opened.createdAt };

  // La solicitud ya quedó: si el link falla, se dice sin perderla.
  try {
    const link = await componentCheckout({
      institutionId: ctx.institution.id,
      actorId: ctx.person.id,
      enrollmentId,
      moduleId,
      delivery: 'redirect',
      payerEmail: null,
      origin: req.nextUrl.origin,
    });
    return { requestedAt: opened.createdAt, payUrl: link.url, payError: null };
  } catch (err) {
    if (!(err instanceof APIError)) throw err;
    return { requestedAt: opened.createdAt, payUrl: null, payError: err.message };
  }
});
