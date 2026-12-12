/** Perfiles oficiales de ALBA en redes (10/12; Instagram 12/12): el pie los enlaza y son el `sameAs` del JSON-LD. */
export const SOCIAL_PROFILES = [
  { network: 'facebook', name: 'Facebook', url: 'https://www.facebook.com/albafuturoeducativo' },
  {
    network: 'instagram',
    name: 'Instagram',
    url: 'https://www.instagram.com/albafuturoeducativo/',
  },
  { network: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/@ALBAFuturoEducativo' },
  { network: 'tiktok', name: 'TikTok', url: 'https://www.tiktok.com/@alba.futuro.educa' },
] as const;

export const SOCIAL_URLS = SOCIAL_PROFILES.map((profile) => profile.url);
