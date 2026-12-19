/** Lo que se escribe de una respuesta rápida propia (14/12); las mismas reglas que el SQL. */

import { z } from 'zod';

const SHORTCUT_PATTERN = /^[a-z0-9-]{2,30}$/;

/** Botones de respuesta (19/12): lo que acepta WhatsApp, también al enviar desde el chat. */
export const replyButtonsSchema = z
  .array(z.string().trim().min(1, 'Un botón está vacío').max(20))
  .max(3)
  // WhatsApp no acepta dos botones con el mismo título.
  .refine((titles) => new Set(titles.map((b) => b.toLowerCase())).size === titles.length, {
    message: 'Dos botones dicen lo mismo',
  });

export const savedReplySchema = z.object({
  // Se acepta con o sin «/» y en mayúsculas: se guarda sin barra y en minúsculas.
  shortcut: z
    .string()
    .trim()
    .toLowerCase()
    .transform((s) => s.replace(/^\//, ''))
    .pipe(z.string().regex(SHORTCUT_PATTERN, 'De 2 a 30 letras, números o guiones, sin espacios')),
  title: z.string().trim().min(1).max(60),
  body: z.string().trim().min(1).max(4000),
  buttons: replyButtonsSchema.default([]),
});

export type SavedReplyFields = z.infer<typeof savedReplySchema>;
