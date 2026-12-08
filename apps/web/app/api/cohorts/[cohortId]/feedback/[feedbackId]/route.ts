/**
 * PATCH /api/cohorts/[cohortId]/feedback/[feedbackId] (6/12) — registrar o retirar la autorización
 * del estudiante, y publicar o quitar su opinión del sitio. Audita en el servidor.
 */

import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { routeParam } from '@/lib/http/admin-input';
import { APIError } from '@/lib/core/errors';
import {
  PUBLICATION_ACTIONS,
  setFeedbackPublication,
} from '@/features/feedback/server/feedback-publication.service';

const schema = z.object({ action: z.enum(PUBLICATION_ACTIONS) });
type Input = z.infer<typeof schema>;

export const PATCH = apiHandler<Input>({ schema, capability: 'cohort.manage' })(async (
  _req,
  routeCtx,
  input
) => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');

  return setFeedbackPublication({
    institutionId: ctx.institution.id,
    cohortId: await routeParam(routeCtx.params, 'cohortId'),
    feedbackId: await routeParam(routeCtx.params, 'feedbackId'),
    actorId: ctx.person.id,
    action: input.action,
  });
});
