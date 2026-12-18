/**
 * Notas de voz desde `/mensajes` (18/12, Kris). SSOT: reference/02-api/endpoints.md (Operación).
 *
 * Sin imports a propósito: lo usan la grabadora del navegador y el servidor.
 */

/** Tope de una nota: 3 min a 32 kb/s son ~720 KB; en AAC (Safari) hasta ~3 MB. Vercel admite 4,5 MB. */
export const VOICE_NOTE_MAX_SECONDS = 180;
export const VOICE_NOTE_MAX_BYTES = 4 * 1024 * 1024;
export const VOICE_NOTE_BITS_PER_SECOND = 32_000;

/**
 * Lo que se graba, en orden: Ogg (Firefox) y WebM (Chrome, que el servidor pasa a Ogg) salen como
 * nota de voz; MP4 (Safari) como audio.
 */
export const RECORDING_TYPES = [
  'audio/ogg;codecs=opus',
  'audio/webm;codecs=opus',
  'audio/mp4',
] as const;

export function pickRecordingType(isSupported: (type: string) => boolean): string | null {
  return RECORDING_TYPES.find((type) => isSupported(type)) ?? null;
}

/** Los tipos que acepta el servidor. */
export const VOICE_NOTE_TYPES = ['audio/ogg', 'audio/webm', 'audio/mp4'] as const;

/** `audio/webm;codecs=opus` → `audio/webm`. */
export function baseType(mime: string): string {
  return mime.split(';')[0]!.trim().toLowerCase();
}

/** Lo que se guarda como texto del mensaje: el mismo marcador que un audio que llega. */
export const VOICE_NOTE_BODY = '[audio]';
