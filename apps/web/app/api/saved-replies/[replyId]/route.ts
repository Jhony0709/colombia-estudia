/**
 * PATCH/DELETE /api/saved-replies/[replyId] — editar o borrar una respuesta rápida del equipo
 * (14/12). `cohort.manage`. SSOT: reference/02-api/endpoints.md (Mensajes).
 */
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import {
  deleteSavedReply,
  updateSavedReply,
} from '@/features/messaging/server/saved-replies.service';
import { savedReplySchema, type SavedReplyFields } from '@/features/messaging/saved-reply-input';

export const PATCH = apiHandler<SavedReplyFields>({
  schema: savedReplySchema,
  capability: 'cohort.manage',
})(async (_req, ctx, input) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return updateSavedReply({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    replyId: await routeParam(ctx.params, 'replyId'),
    input,
  });
});

export const DELETE = apiHandler({ capability: 'cohort.manage' })(async (_req, ctx) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return deleteSavedReply({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    replyId: await routeParam(ctx.params, 'replyId'),
  });
});
