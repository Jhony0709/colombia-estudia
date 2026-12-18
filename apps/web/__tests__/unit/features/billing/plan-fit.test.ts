/** Plan hasta el grado (18/12): cuántas cuotas caben y qué abre cada una. */

import {
  graduationFit,
  installmentsUntil,
  parseDay,
  scheduleDates,
  spreadStages,
} from '@/features/billing/plan-fit';

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const iso = (x: Date | null) => x?.toISOString().slice(0, 10) ?? null;

describe('scheduleDates', () => {
  it('suma meses, quincenas o semanas desde la primera', () => {
    expect(scheduleDates(d('2027-01-15'), 3, 'MONTHLY').map(iso)).toEqual([
      '2027-01-15',
      '2027-02-15',
      '2027-03-15',
    ]);
    expect(scheduleDates(d('2027-01-15'), 2, 'BIWEEKLY').map(iso)).toEqual([
      '2027-01-15',
      '2027-01-29',
    ]);
    expect(scheduleDates(d('2027-01-15'), 2, 'WEEKLY').map(iso)).toEqual([
      '2027-01-15',
      '2027-01-22',
    ]);
  });
});

describe('installmentsUntil', () => {
  it('cuenta las que vencen hasta el grado, incluido ese día', () => {
    expect(installmentsUntil(d('2027-01-15'), d('2027-07-15'), 'MONTHLY')).toBe(7);
    expect(installmentsUntil(d('2027-01-15'), d('2027-07-14'), 'MONTHLY')).toBe(6);
  });

  it('cero si la primera vence después del grado', () => {
    expect(installmentsUntil(d('2027-08-01'), d('2027-07-15'), 'WEEKLY')).toBe(0);
  });

  it('no pasa del tope de 36', () => {
    expect(installmentsUntil(d('2027-01-01'), d('2030-01-01'), 'WEEKLY')).toBe(36);
  });
});

describe('graduationFit', () => {
  it('con más espacio que componentes, una cuota por componente', () => {
    const fit = graduationFit(d('2027-01-15'), d('2027-10-15'), 'BIWEEKLY', 6);
    expect(fit.count).toBe(6);
    expect(iso(fit.lastDueOn)).toBe('2027-03-26');
  });

  it('con menos espacio, las que caben', () => {
    const fit = graduationFit(d('2027-01-15'), d('2027-07-15'), 'MONTHLY', 10);
    expect(fit.count).toBe(7);
    expect(iso(fit.lastDueOn)).toBe('2027-07-15');
  });

  it('sin ruta por componentes, todas las que caben', () => {
    expect(graduationFit(d('2027-01-15'), d('2027-07-15'), 'MONTHLY', 0).count).toBe(7);
  });

  it('sin ninguna, sin última fecha', () => {
    expect(graduationFit(d('2027-08-01'), d('2027-07-15'), 'MONTHLY', 10)).toEqual({
      count: 0,
      lastDueOn: null,
    });
  });
});

describe('spreadStages', () => {
  const ids = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10'];

  it('10 componentes en 7 cuotas: las tres primeras abren dos', () => {
    expect(spreadStages(ids, 7)).toEqual({
      c1: 1,
      c2: 1,
      c3: 2,
      c4: 2,
      c5: 3,
      c6: 3,
      c7: 4,
      c8: 5,
      c9: 6,
      c10: 7,
    });
  });

  it('uno por cuota cuando alcanzan; las de sobra no abren nada', () => {
    expect(spreadStages(['a', 'b'], 3)).toEqual({ a: 1, b: 2 });
  });

  it('sin cuotas, nada', () => {
    expect(spreadStages(ids, 0)).toEqual({});
  });
});

describe('parseDay', () => {
  it('acepta YYYY-MM-DD y rechaza lo demás', () => {
    expect(iso(parseDay('2027-07-15'))).toBe('2027-07-15');
    expect(parseDay('')).toBeNull();
    expect(parseDay('15/07/2027')).toBeNull();
  });
});
