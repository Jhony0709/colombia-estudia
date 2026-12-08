/**
 * Google Tag Manager del sitio público (6/12, propuesta SEA/SEO, lámina 20: medición). Solo con
 * `NEXT_PUBLIC_GTM_ID` (`GTM-…`); sin ella no se carga nada y la CSP no cambia.
 */

const ID = /^GTM-[A-Z0-9]+$/;

export function gtmId(): string | null {
  const id = process.env.NEXT_PUBLIC_GTM_ID?.trim() ?? '';
  return ID.test(id) ? id : null;
}

/** Lo que GTM, GA4 y Google Ads necesitan además de lo propio (guía de CSP de Google). */
export const GTM_CSP = {
  img: 'https://*.googletagmanager.com https://*.google-analytics.com https://*.g.doubleclick.net https://www.google.com https://www.google.com.co',
  connect:
    'https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.g.doubleclick.net https://www.google.com https://www.google.com.co https://pagead2.googlesyndication.com',
  frame: 'https://td.doubleclick.net https://www.googletagmanager.com',
};

/** El cargador oficial, con el nonce para lo que inyecte GTM. `id` ya validado por `gtmId`. */
export function gtmLoader(id: string): string {
  return `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;var n=d.querySelector('script[nonce]');n&&j.setAttribute('nonce',n.nonce||n.getAttribute('nonce'));f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${id}');`;
}
