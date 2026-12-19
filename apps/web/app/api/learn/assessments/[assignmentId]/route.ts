/**
 * GET /api/learn/assessments/[assignmentId] — la pantalla previa de un examen para la app
 * (18/12): lo mismo que `/aprender/examen/[id]` (`getAssessmentForStudent`), sin la barra de la
 * ruta, y el WhatsApp para pedir otra oportunidad. SSOT: reference/02-api/endpoints.md (Aprender).
 */

import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { routeParam } from '@/lib/http/admin-input';
import { APIError } from '@/lib/core/errors';
import { businessPhone } from '@/lib/whatsapp/cloud-api';
import { getAssessmentForStudent } from '@/features/learn/server/attempt.service';

export const GET = apiHandler({ capability: 'assessment.take' })(async (_req, routeCtx) => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  const view = await getAssessmentForStudent({
    institutionId: ctx.institution.id,
    personId: ctx.person.id,
    assignmentId: await routeParam(routeCtx.params, 'assignmentId'),
  });
  if (view.gate?.kind === 'NOT_ASSIGNED') throw new APIError('Not found', 'NOT_FOUND');
  return {
    gate: view.gate,
    assessment: view.assessment,
    active: view.active,
    attempts: view.attempts,
    cannotStart: view.cannotStart,
    blocked: view.blocked,
    attemptRequest: view.attemptRequest,
    navigation: view.navigation,
    phone: businessPhone() ?? ctx.institution.supportPhone ?? null,
  };
});
