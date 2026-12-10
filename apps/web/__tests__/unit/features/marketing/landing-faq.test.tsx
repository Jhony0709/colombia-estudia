/** @jest-environment node */
/**
 * Preguntas de la portada (23/11): el precio sale de la plataforma, igual en la página y en
 * FAQPage, y cada respuesta enlaza a su guía. SSOT: features/marketing/sections/faq.tsx.
 */

import { renderToStaticMarkup } from 'react-dom/server';

type Messages = Record<string, unknown>;
const read = (root: Messages, path: string) =>
  path.split('.').reduce<unknown>((node, part) => (node as Messages)?.[part], root);

jest.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => {
    const root = read(jest.requireActual('@/messages/es-CO.json'), namespace) as Messages;
    const t = (key: string, values: Record<string, string> = {}) =>
      String(read(root, key)).replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? '');
    t.raw = (key: string) => read(root, key);
    return t;
  },
  getFormatter: async () => ({ number: (n: number) => n.toFixed(1).replace('.', ',') }),
}));
jest.mock('next/headers', () => ({ headers: async () => ({ get: () => 'nonce-1' }) }));
jest.mock('@/features/marketing/sections/faq-item', () => ({
  FaqItem: ({ question, children }: { question: React.ReactNode; children: React.ReactNode }) => (
    <div>
      <p>{question}</p>
      {children}
    </div>
  ),
}));
jest.mock('@/features/marketing/motion/Reveal', () => ({
  Reveal: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { Faq } from '@/features/marketing/sections/faq';
import { StructuredData } from '@/features/marketing/structured-data';
import { SOCIAL_PROFILES } from '@/features/marketing/social-profiles';
import { Ratings } from '@/features/marketing/sections/ratings';

const prices = { modulePrice: '$95.000' };
const contact = { href: 'https://wa.me/1', external: true, label: 'WhatsApp' };

it('el precio y los enlaces a las guías se ven en la respuesta', async () => {
  const html = renderToStaticMarkup(await Faq({ contact: contact as never, prices }));
  expect(html).toContain('etapas de $95.000');
  expect(html).toContain('depende del último grado que aprobaste');
  expect(html).toContain('href="/cuanto-cuesta-el-bachillerato"');
  expect(html).toContain('href="/bachillerato-por-ciclos"');
  expect(html).not.toMatch(/\{\w+\}/);
});

// 6/12: las preguntas son las de los chats, en su orden, y cada una se puede hacer por WhatsApp.
it('empieza por el precio y cada respuesta ofrece preguntarla por WhatsApp', async () => {
  const html = renderToStaticMarkup(await Faq({ contact: contact as never, prices }));
  const questions = [...html.matchAll(/¿[^<¿]+\?/g)].map((m) => m[0]);
  // La primera es la entradilla («¿Tienes otra duda?»).
  expect(questions.slice(1, 4)).toEqual([
    '¿Cuánto cuesta el bachillerato?',
    '¿El título es válido en Colombia?',
    '¿Cómo me inscribo y qué necesito?',
  ]);
  expect(html).toContain('¿Tienen sede? ¿Puedo estudiar presencial?');
  expect(html.match(/Preguntar esto por WhatsApp/g)).toHaveLength(7);
  expect(html).toContain(
    `https://wa.me/1?text=${encodeURIComponent('Hola 👋 Tengo una pregunta: ¿Cuánto cuesta el bachillerato?')}`
  );
  const mail = renderToStaticMarkup(
    await Faq({ contact: { href: 'mailto:a@b.co', external: false }, prices })
  );
  expect(mail).not.toContain('Preguntar esto por WhatsApp');
});

it('FAQPage dice lo mismo que la página', async () => {
  const institution = {
    name: 'ALBA',
    supportEmail: 'info@alba.test',
    supportPhone: null,
    dataPolicyUrl: null,
  };
  const html = renderToStaticMarkup(await StructuredData({ institution, prices }));
  expect(html).toContain('etapas de $95.000');
  expect(html).not.toMatch(/\{\w+\}/);
});

const rating = {
  average: 4.6,
  responses: 23,
  scores: { usefulness: 4.7, understanding: 4.6, clarity: 4.4, support: 4.8 },
  reviews: [
    {
      id: 'f1',
      author: 'Laura M.',
      moduleName: 'Introducción',
      text: 'Voy a mi ritmo.',
      rating: 4.8,
      date: '2026-11-30T15:00:00.000Z',
    },
  ],
};

// 6/12: la calificación de la encuesta va como `Course` con `AggregateRating`, nunca en la organización.
it('con calificación, el programa lleva su AggregateRating', async () => {
  const institution = {
    name: 'ALBA',
    supportEmail: 'info@alba.test',
    supportPhone: null,
    dataPolicyUrl: null,
  };
  const html = renderToStaticMarkup(await StructuredData({ institution, prices, rating }));
  const graph = JSON.parse(/<script[^>]*>(.*?)<\/script>/.exec(html)![1]!)['@graph'] as Array<
    Record<string, unknown>
  >;
  const course = graph.find((node) => node['@type'] === 'Course')!;
  expect(course.aggregateRating).toEqual({
    '@type': 'AggregateRating',
    ratingValue: 4.6,
    ratingCount: 23,
    bestRating: 5,
    worstRating: 1,
  });
  // Las opiniones publicadas, las mismas que se leen en la sección.
  expect(course.review).toEqual([
    {
      '@type': 'Review',
      author: { '@type': 'Person', name: 'Laura M.' },
      datePublished: '2026-11-30',
      reviewBody: 'Voy a mi ritmo.',
      reviewRating: { '@type': 'Rating', ratingValue: 4.8, bestRating: 5, worstRating: 1 },
    },
  ]);
  const org = graph.find((node) => node['@type'] === 'EducationalOrganization')!;
  expect(org).not.toHaveProperty('aggregateRating');
  expect(org).toHaveProperty('sameAs', SOCIAL_PROFILES);
});

it('las opiniones publicadas están en el HTML del servidor, firmadas', async () => {
  const html = renderToStaticMarkup(await Ratings({ rating }));
  expect(html).toContain('4,6 de 5');
  expect(html).toContain('<blockquote');
  expect(html).toContain('«Voy a mi ritmo.»');
  expect(html).toContain('Laura M. · Introducción');
  expect(html).toContain('con la autorización de cada estudiante');
  expect(html).not.toMatch(/\{\w+\}/);
  const empty = renderToStaticMarkup(await Ratings({ rating: { ...rating, reviews: [] } }));
  expect(empty).not.toContain('<blockquote');
});
