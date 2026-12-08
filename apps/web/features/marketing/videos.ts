/**
 * Los videos del sitio (6/12, Kris: matrícula y pago). El ID de YouTube de cada uno; `null` = aún
 * no hay video y su bloque no se pinta. Salen de `videos/repasos/temas/proceso/` (16:9); para Shorts
 * (9:16), `VERTICAL_VIDEOS`.
 */
export const SITE_VIDEOS = {
  enroll: null as string | null,
  payment: null as string | null,
};
export const VERTICAL_VIDEOS = false;

export type SiteVideoKey = keyof typeof SITE_VIDEOS;

const YOUTUBE_ID = /^[\w-]{11}$/;

/** Los que tienen un ID válido, en orden. */
export function siteVideos(keys: readonly SiteVideoKey[] = ['enroll', 'payment']) {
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
