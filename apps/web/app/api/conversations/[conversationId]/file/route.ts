/**
 * GET /api/conversations/[conversationId]/file — la ficha del chat para la app (19/12), lo que
 * `/mensajes/[id]` pinta al lado: `studentFileOf` de la persona enlazada, su solicitud de seguir con
 * el bachillerato (`pendingContinueOf`) y qué puede hacer quien mira. `cohort.manage`.
 * SSOT: reference/02-api/endpoints.md (Operación).
 */

import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { APIError } from '@/lib/core/errors';
import { routeParam } from '@/lib/http/admin-input';
import { logger } from '@/lib/observability/logger';
import { getConversation } from '@/features/messaging/server/conversations.service';
import { studentFileOf } from '@/features/messaging/server/student-file.service';
import { pendingContinueOf } from '@/features/learn/server/continue.service';

export const GET = apiHandler({ capability: 'cohort.manage' })(async (_req, routeCtx) => {
  const ctx = await getRequestContext();
  const institutionId = ctx.institution.id;
  const conversationId = await routeParam(routeCtx.params, 'conversationId');
  const conversation = await getConversation({ institutionId, conversationId });
  if (!conversation) throw new APIError('Not found', 'NOT_FOUND');
  const can = (capability: Parameters<typeof ctx.capabilities.get>[0]) =>
    (ctx.capabilities.get(capability)?.length ?? 0) > 0;
  const personId = conversation.personId;
  const [file, wantsToContinue] = await Promise.all([
    // Como en la web: si la ficha falla, el chat se atiende igual.
    personId
      ? studentFileOf({ institutionId, personId, withAccount: can('billing.manage') }).catch(
          (err: unknown) => {
            logger.warn({ event: 'chat-student-file-failed', conversationId, error: String(err) });
            return null;
          }
        )
      : null,
    personId ? pendingContinueOf({ institutionId, personId }) : null,
  ]);
  return {
    file,
    wantsToContinue,
    can: {
      createPerson: can('people.manage'),
      charge: can('billing.manage'),
      enroll: can('cohort.manage'),
    },
  };
});
