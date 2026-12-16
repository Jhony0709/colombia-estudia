/** Lo que se escribe de una respuesta rápida propia (14/12); las mismas reglas que el SQL. */

import { z } from 'zod';

const SHORTCUT_PATTERN = /^[a-z0-9-]{2,30}$/;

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
});

export type SavedReplyFields = z.infer<typeof savedReplySchema>;
