/**
 * Los videos del sitio (6/12, Kris: matrícula y pago). El ID de YouTube de cada uno; `null` = aún
 * no hay video y su bloque no se pinta. Salen de `videos/repasos/youtube/guiones/` (16:9); para
 * Shorts (9:16), `VERTICAL_VIDEOS`.
 */
export const SITE_VIDEOS = {
  enroll: 'GOnei80Rh6o' as string | null,
  payment: 'u-WxfAPQEPU' as string | null,
  finish: 'HrBIrqiTiWY' as string | null,
  study: 'V-jEUTykAas' as string | null,
  // «Así funciona ALBA» (17/12, Kris): el «Explícame» del hero; guion en `explica/asi-funciona.json`.
  explain: null as string | null,
};
/** La miniatura de cada uno, servida desde el sitio (9/12): la misma que en YouTube. */
export const posterOf = (key: SiteVideoKey) => `/landing/videos/${key}.webp`;

/** Fecha de subida de cada uno, para su VideoObject (12/12: «Terminar» se volvió a subir). */
export const VIDEOS_UPLOADED: Record<SiteVideoKey, string> = {
  enroll: '2026-12-08',
  payment: '2026-12-08',
  finish: '2026-12-12',
  study: '2026-12-08',
  // Poner la fecha real de subida junto con el ID.
  explain: '2026-12-17',
};
export const VERTICAL_VIDEOS = false;

export type SiteVideoKey = keyof typeof SITE_VIDEOS;

const YOUTUBE_ID = /^[\w-]{11}$/;

/** Los que tienen un ID válido, en orden. */
export function siteVideos(keys = Object.keys(SITE_VIDEOS) as readonly SiteVideoKey[]) {
  return keys.flatMap((key) => {
    const id = SITE_VIDEOS[key];
    return id && YOUTUBE_ID.test(id) ? [{ key, id }] : [];
  });
}

/** Con algún video, la CSP deja la miniatura y el reproductor de YouTube (sin cookies). */
export const VIDEO_CSP = {
  img: 'https://i.ytimg.com',
  frame: 'https://www.youtube-nocookie.com',
};
