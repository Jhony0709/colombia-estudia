/**
 * `/mensajes/[conversationId]` — un chat (5/11). SSOT: reference/01-routing/routes.md.
 *
 * El hilo en orden (lo de la persona a la izquierda; el bot y el equipo a la derecha), quién lo
 * atiende y la única acción que toca: tomarlo, responder o, quien lo tomó, cerrarlo. Desde el
 * 6/12 es una mesa de trabajo: la cola y la ficha al lado (`conversation-view.tsx`).
 */

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireCapability } from '@/lib/authz/with-capability';
import { getRequestContext } from '@/lib/authz/request-context';
import {
  conversationsPulse,
  countWaitingConversations,
  getConversation,
  listConversations,
} from '@/features/messaging/server/conversations.service';
import { studentFileOf } from '@/features/messaging/server/student-file.service';
import { botContext } from '@/features/messaging/server/facts.service';
import { quickReplies } from '@/features/messaging/quick-replies';
import { listSavedReplies } from '@/features/messaging/server/saved-replies.service';
import { pendingContinueOf } from '@/features/learn/server/continue.service';
import { logger } from '@/lib/observability/logger';
import { staffLinks } from '@/lib/nav/staff-links';
import { ConversationView } from '../conversation-view';
import { queueOf } from '../status';

export const metadata: Metadata = { title: 'Chat' };

// La cola al lado del chat: los primeros; el resto, en `/mensajes`.
const QUEUE_SIZE = 30;

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  await requireCapability('cohort.manage');
  const ctx = await getRequestContext();
  if (!ctx.person) notFound();
  const institutionId = ctx.institution.id;
  const personId = ctx.person.id;
  const { conversationId } = await params;
  const now = new Date();
  // Las huellas antes que los datos: lo que cambie entre medias dispara otro refresco.
  const [stamp, inboxStamp] = await Promise.all([
    conversationsPulse({ institutionId, conversationId }),
    conversationsPulse({ institutionId }),
  ]);
  const conversation = await getConversation({ institutionId, conversationId, now });
  if (!conversation) notFound();

  const view = queueOf(conversation, personId);
  const links = staffLinks(ctx.capabilities);
  const can = (capability: Parameters<typeof ctx.capabilities.get>[0]) =>
    (ctx.capabilities.get(capability)?.length ?? 0) > 0;
  const [rows, waiting, bot, file, teamReplies, wantsToContinue] = await Promise.all([
    listConversations({ institutionId, personId, view, take: QUEUE_SIZE }),
    countWaitingConversations(institutionId),
    botContext(institutionId, now),
    // La ficha acompaña: si no se puede leer, el chat se atiende igual.
    conversation.personId
      ? studentFileOf({
          institutionId,
          personId: conversation.personId,
          withAccount: can('billing.manage'),
          now,
        }).catch((err: unknown) => {
          logger.warn({ event: 'chat-student-file-failed', conversationId, error: String(err) });
          return null;
        })
      : null,
    listSavedReplies(institutionId),
    conversation.personId
      ? pendingContinueOf({ institutionId, personId: conversation.personId })
      : null,
  ]);

  return (
    <ConversationView
      conversation={conversation}
      file={file}
      personHref={links.person(conversation.personCode)}
      cohortHref={file?.enrollment ? links.cohort(file.enrollment.cohortId) : null}
      personId={personId}
      can={{ createPerson: can('people.manage'), charge: can('billing.manage') }}
      queue={{ view, rows, waiting }}
      quickReplies={quickReplies(bot)}
      teamReplies={teamReplies}
      stamps={{ conversation: stamp, inbox: inboxStamp }}
      now={now}
      wantsToContinue={wantsToContinue}
    />
  );
}
