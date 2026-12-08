import { Lexend } from 'next/font/google';

/**
 * Lexend, la letra de la marca ALBA: la web pública (19/9; manual ALBA, 5/10: 400/500/600/700) y,
 * desde el 2/12, los títulos del producto (`--font-heading`, reference/03-ui/tokens.md). No trae
 * `tnum` (ver sans.ts): por eso no entra en cifras ni en lectura. `next/font/google` la
 * descarga en la build y la sirve desde `_next/static`: `font-src 'self'` de la CSP basta.
 */
export const lexend = Lexend({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-site',
  display: 'swap',
});
