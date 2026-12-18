/**
 * POST /api/conversations/[conversationId]/messages/audio — nota de voz desde `/mensajes` (18/12).
 * Cuerpo: los bytes de la grabación, con su `Content-Type` (`audio/ogg`, `audio/webm` o
 * `audio/mp4`), o `multipart/form-data` con `file` (la app, 18/12); `?replyToId=` para citar.
 * Las mismas reglas que responder con texto.
 * `cohort.manage`. SSOT: reference/02-api/endpoints.md (Operación).
 */

import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { requireInstitutionId, routeParam } from '@/lib/http/admin-input';
import { sendVoiceNote } from '@/features/messaging/server/conversations.service';
import { VOICE_NOTE_MAX_BYTES } from '@/features/messaging/voice-note';

const replyTo = z.string().cuid().nullable();

export const POST = apiHandler({ capability: 'cohort.manage' })(async (req, ctx) => {
  if (!ctx.personId) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > VOICE_NOTE_MAX_BYTES) {
    throw new APIError('La nota de voz es demasiado larga', 'VALIDATION_ERROR');
  }
  const parsed = replyTo.safeParse(req.nextUrl.searchParams.get('replyToId'));
  if (!parsed.success) throw new APIError('Mensaje citado no válido', 'VALIDATION_ERROR');
  const type = req.headers.get('content-type') ?? '';
  let file: { bytes: Uint8Array<ArrayBuffer>; mime: string };
  if (type.startsWith('multipart/form-data')) {
    const part = (await req.formData().catch(() => null))?.get('file');
    if (!(part instanceof Blob)) throw new APIError('Falta la grabación', 'VALIDATION_ERROR');
    file = { bytes: new Uint8Array(await part.arrayBuffer()), mime: part.type };
  } else {
    file = { bytes: new Uint8Array(await req.arrayBuffer()), mime: type };
  }
  return sendVoiceNote({
    institutionId: requireInstitutionId(ctx.institutionId),
    actorId: ctx.personId,
    conversationId: await routeParam(ctx.params, 'conversationId'),
    ...file,
    replyToId: parsed.data,
  });
});
