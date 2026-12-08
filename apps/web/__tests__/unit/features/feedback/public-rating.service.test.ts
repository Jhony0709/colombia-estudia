/** @jest-environment node */
/**
 * La calificación pública (6/12): el promedio real de la encuesta de etapa, sin vistas de
 * estudiante, y nada con menos de 10 respuestas. Las opiniones: solo autorizadas y publicadas.
 */

jest.mock('server-only', () => ({}));
const mockAggregate = jest.fn();
const mockFindMany = jest.fn();
jest.mock('@/lib/db/tenant', () => ({
  createTenantClient: () => ({
    moduleFeedback: { aggregate: mockAggregate, findMany: mockFindMany },
  }),
}));
jest.mock('@/features/feedback/server/feedback.service', () => ({
  FEEDBACK_SCORES: ['usefulness', 'understanding', 'clarity', 'support'],
}));

import { publicRating, reviewAuthor } from '@/features/feedback/server/public-rating.service';

const avg = (support: number | null) => ({
  usefulness: 4.62,
  understanding: 4.4,
  clarity: 4.0,
  support,
});

beforeEach(() => mockFindMany.mockReset().mockResolvedValue([]));

it('con menos de 10 respuestas no publica nada', async () => {
  mockAggregate.mockResolvedValue({ _avg: avg(5), _count: { _all: 9 } });
  expect(await publicRating('inst-1')).toBeNull();
});

it('promedia lo que hay, con un decimal, y deja fuera las vistas de estudiante', async () => {
  mockAggregate.mockResolvedValue({ _avg: avg(null), _count: { _all: 12 } });
  expect(await publicRating('inst-1')).toEqual({
    average: 4.3,
    responses: 12,
    scores: { usefulness: 4.6, understanding: 4.4, clarity: 4, support: null },
    reviews: [],
  });
  expect(mockAggregate).toHaveBeenCalledWith(
    expect.objectContaining({ where: { enrollment: { isPreview: false } } })
  );
});

it('firma con el primer nombre y la inicial del apellido', () => {
  expect(reviewAuthor('Laura Marcela', 'gómez Ruiz')).toBe('Laura G.');
  expect(reviewAuthor(' Ana ', '')).toBe('Ana');
});

it('las opiniones: autorizadas, publicadas, con comentario y de personas no anonimizadas', async () => {
  mockAggregate.mockResolvedValue({ _avg: avg(5), _count: { _all: 12 } });
  mockFindMany.mockResolvedValue([
    {
      id: 'f1',
      comment: 'Voy a mi ritmo.',
      usefulness: 5,
      understanding: 4,
      clarity: 5,
      support: null,
      createdAt: new Date('2026-11-30T15:00:00Z'),
      module: { name: 'Introducción' },
      enrollment: { student: { givenName: 'Laura', familyName: 'Martínez' } },
    },
  ]);
  const rating = await publicRating('inst-1');
  expect(rating?.reviews).toEqual([
    {
      id: 'f1',
      author: 'Laura M.',
      moduleName: 'Introducción',
      text: 'Voy a mi ritmo.',
      rating: 4.7,
      date: '2026-11-30T15:00:00.000Z',
    },
  ]);
  expect(mockFindMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        publishedAt: { not: null },
        publishConsentAt: { not: null },
        comment: { not: null },
        enrollment: { isPreview: false, student: { anonymizedAt: null } },
      },
      take: 6,
    })
  );
});
