/** @jest-environment node */
/**
 * «Así se ve estudiar en ALBA» (8/12): las tres pantallas en el carrusel de Fluxus, todas en el
 * HTML del servidor y sin estilos en línea (CSP). SSOT: features/marketing/sections/product-shots.tsx.
 */

import { renderToStaticMarkup } from 'react-dom/server';

type Messages = Record<string, unknown>;
const read = (root: Messages, path: string) =>
  path.split('.').reduce<unknown>((node, part) => (node as Messages)?.[part], root);

jest.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => {
    const root = read(jest.requireActual('@/messages/es-CO.json'), namespace) as Messages;
    const t = (key: string) => String(read(root, key));
    t.raw = (key: string) => read(root, key);
    return t;
  },
}));
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ src, alt }: { src: string; alt: string }) => (
    <span role="img" aria-label={alt} data-src={src} />
  ),
}));
jest.mock('@/features/marketing/motion/Reveal', () => ({
  Reveal: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { ProductShots } from '@/features/marketing/sections/product-shots';

it('las tres pantallas van en el carrusel, con su nombre, sus botones y «1 de 3»', async () => {
  const html = renderToStaticMarkup(await ProductShots());
  expect(html).toContain('aria-roledescription="carousel"');
  expect(html).toContain('aria-label="Pantallas de la plataforma"');
  expect(html.match(/class="fx-carousel__item"/g)).toHaveLength(3);
  expect(html.match(/role="img"/g)).toHaveLength(3);
  expect(html).toContain('Sigues donde quedaste');
  expect(html).toContain('>1 de 3<');
  expect(html).toContain('aria-label="Pantalla siguiente"');
  expect(html).toContain('data-grid-from="56"');
  // La CSP no admite estilos en línea.
  expect(html).not.toContain('style=');
});
