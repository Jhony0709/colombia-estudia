import type { Tone } from '@fluxus-ui/ui/markup';
import type {
  ConversationRow,
  ConversationView,
} from '@/features/messaging/server/conversations.service';

/** El color del estado de un chat: lo que espera asesor resalta; lo del bot y lo cerrado, no. */
export const STATUS_VARIANT: Record<ConversationRow['status'], Tone> = {
  WAITING: 'warning',
  OPEN: 'info',
  BOT: 'neutral',
  CLOSED: 'neutral',
};

/** La cola de la bandeja a la que pertenece un chat, para quien lo mira. */
export function queueOf(
  chat: { status: ConversationRow['status']; assignedToId: string | null },
  personId: string
): ConversationView {
  if (chat.status === 'WAITING') return 'waiting';
  if (chat.status === 'OPEN') return chat.assignedToId === personId ? 'mine' : 'open';
  return chat.status === 'BOT' ? 'bot' : 'closed';
}

/** Dónde está cada cola en `/mensajes`. */
export const QUEUE_HREF: Record<ConversationView, string> = {
  waiting: '/mensajes',
  mine: '/mensajes?seccion=mios',
  open: '/mensajes?seccion=en-curso',
  bot: '/mensajes?seccion=bot',
  closed: '/mensajes?seccion=cerrados',
};
