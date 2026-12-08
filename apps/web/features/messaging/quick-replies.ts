/**
 * Respuestas rápidas del asesor (6/12): lo mismo que dice el bot, con los datos de la plataforma
 * (precio vigente, requisitos…), para ponerlo en la caja de respuesta y ajustarlo antes de
 * enviar. Puro: el texto sale de `answerFor`, así el asesor y el bot no dicen cosas distintas.
 */

import { answerFor, CHOICES, TOPICS, type BotContext } from './bot';

export const QUICK_REPLY_IDS = [
  CHOICES.programs,
  TOPICS.priceDetail,
  CHOICES.payments,
  CHOICES.requirements,
  CHOICES.legal,
  CHOICES.campus,
  TOPICS.duration,
] as const;

export interface QuickReply {
  id: (typeof QUICK_REPLY_IDS)[number];
  text: string;
}

export function quickReplies(ctx: BotContext): QuickReply[] {
  return QUICK_REPLY_IDS.flatMap((id) => {
    const reply = answerFor(id, ctx);
    return reply ? [{ id, text: reply.text }] : [];
  });
}
