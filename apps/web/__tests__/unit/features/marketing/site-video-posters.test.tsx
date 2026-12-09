/** @jest-environment node */
/**
 * Las miniaturas propias de los videos (9/12): la fachada usa la del sitio y no pide nada a
 * YouTube hasta que se toca; la portada muestra el de terminar el bachillerato.
 */

import { renderToStaticMarkup } from 'react-dom/server';

type Messages = Record<string, unknown>;
const read = (root: Messages, path: string) =>
  path.split('.').reduce<unknown>((node, part) => (node as Messages)?.[part], root);

jest.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => {
    const root = read(jest.requireActual('@/messages/es-CO.json'), namespace) as Messages;
    return (key: string) => String(read(root, key));
  },
}));
jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));
function mockPassthrough({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>;
}
jest.mock('@/features/marketing/motion/Reveal', () => ({ Reveal: mockPassthrough }));
jest.mock('@/features/marketing/motion/MaskReveal', () => ({ MaskReveal: mockPassthrough }));
jest.mock('@/features/marketing/motion/Stagger', () => ({ Stagger: mockPassthrough }));

import { VideoFacade } from '@/features/marketing/video-facade';
import { AdultLearning } from '@/features/marketing/sections/adult-learning';
import { SITE_VIDEOS } from '@/features/marketing/videos';

const facade = (poster?: string) =>
  renderToStaticMarkup(
    <VideoFacade
      id="Tx7oNJmgR8A"
      title="T"
      playLabel="Ver video"
      vertical={false}
      poster={poster}
    />
  );

it('con miniatura propia no pide la de YouTube', () => {
  const html = facade('/landing/videos/finish.webp');
  expect(html).toContain('src="/landing/videos/finish.webp"');
  expect(html).not.toContain('ytimg');
  expect(html).not.toContain('<iframe');
});

it('sin ella, la de YouTube', () => {
  expect(facade()).toContain('https://i.ytimg.com/vi/Tx7oNJmgR8A/hqdefault.jpg');
});

it('la portada muestra el video de terminar el bachillerato, y sin ID nada', async () => {
  const html = renderToStaticMarkup(await AdultLearning());
  expect(html).toContain('Míralo en menos de un minuto');
  expect(html).toContain('src="/landing/videos/finish.webp"');

  const id = SITE_VIDEOS.finish;
  SITE_VIDEOS.finish = null;
  try {
    expect(renderToStaticMarkup(await AdultLearning())).not.toContain('Míralo');
  } finally {
    SITE_VIDEOS.finish = id;
  }
});
