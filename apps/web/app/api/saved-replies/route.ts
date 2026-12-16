/**
 * GET /api/saved-replies — las del equipo y las sugeridas del bot (15/12, para la app).
 * POST /api/saved-replies — crear una respuesta rápida del equipo (`{ shortcut, title, body }`)
 * (14/12). `cohort.manage`. SSOT: reference/02-api/endpoints.md (Mensajes).
 */
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId } from '@/lib/http/admin-input';
import {
  createSavedReply,
  listSavedReplies,
} from '@/features/messaging/server/saved-replies.service';
import { botContext } from '@/features/messaging/server/facts.service';
import { quickReplies } from '@/features/messaging/quick-replies';
import { savedReplySchema, type SavedReplyFields } from '@/features/messaging/saved-reply-input';

/** GET: las del equipo y las sugeridas del bot, para la caja del chat de la app (15/12). */
export const GET = apiHandler({ capability: 'cohort.manage' })(async (_req, ctx) => {
  const institutionId = requireInstitutionId(ctx.institutionId);
  const [team, bot] = await Promise.all([
    listSavedReplies(institutionId),
    botContext(institutionId),
  ]);
  return { team, suggested: quickReplies(bot) };
});

export const POST = apiHandler<SavedReplyFields>({
  schema: savedReplySchema,
  capability: 'cohort.manage',
})(async (_req, ctx, input) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return createSavedReply({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    input,
  });
});
