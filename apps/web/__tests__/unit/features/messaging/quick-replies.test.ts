/** @jest-environment node */
/**
 * Respuestas rápidas del asesor (6/12): el mismo texto que dice el bot, con el precio de la
 * plataforma. SSOT: features/messaging/quick-replies.ts, bot.ts.
 */

import { answerFor, type BotContext } from '@/features/messaging/bot';
import { DEFAULT_FACTS } from '@/features/messaging/facts';
import { QUICK_REPLY_IDS, quickReplies } from '@/features/messaging/quick-replies';
import messages from '@/messages/es-CO.json';

const ctx: BotContext = {
  siteUrl: 'https://alba.test',
  policyUrl: 'https://alba.test/politica-de-datos',
  facts: { ...DEFAULT_FACTS, modulePrice: 123_000 },
  introOpen: true,
  advisorsOpen: true,
};

it('una por tema, con el texto del bot y el precio vigente', () => {
  const replies = quickReplies(ctx);
  expect(replies.map((r) => r.id)).toEqual([...QUICK_REPLY_IDS]);
  for (const reply of replies) expect(reply.text).toBe(answerFor(reply.id, ctx)?.text);
  expect(replies[0]?.text).toContain('$123.000');
});

it('cada una tiene su rótulo en la caja de respuesta', () => {
  expect(Object.keys(messages.messaging.actions.quick.items).sort()).toEqual(
    [...QUICK_REPLY_IDS].sort()
  );
});
