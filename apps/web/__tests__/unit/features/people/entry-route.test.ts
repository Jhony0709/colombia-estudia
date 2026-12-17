/** Entrada al bachillerato (17/12). SSOT: features/people/entry-route.ts. */

import { approvedGradeOf, entryRouteOf } from '@/features/people/entry-route';

describe('entryRouteOf', () => {
  it.each([
    [5, 6, 10, 1],
    [6, 7, 10, 1],
    [7, 8, 8, 3],
    [8, 9, 6, 5],
    [9, 10, 6, 5],
    [10, 11, 4, 7],
  ])('aprobó %i.º: empieza en %i.º con %i componentes desde el %i', (grade, start, count, from) => {
    expect(entryRouteOf(grade)).toEqual({
      startGrade: start,
      components: count,
      fromComponent: from,
    });
  });

  it('por debajo de 5.º entra por el primero', () => {
    expect(entryRouteOf(3)).toEqual({ startGrade: 6, components: 10, fromComponent: 1 });
  });
});

describe('approvedGradeOf', () => {
  it.each([
    ['9°', 9],
    ['5° o menos', 5],
    ['11° sin graduarme', 10],
    ['3', 5],
    ['noveno', null],
    [undefined, null],
  ])('%s → %s', (answer, grade) => {
    expect(approvedGradeOf(answer)).toBe(grade);
  });
});
