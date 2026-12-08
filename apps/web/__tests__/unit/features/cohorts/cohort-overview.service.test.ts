/** @jest-environment node */
/**
 * Cómo va cada cohorte en `/cohortes` (7/12): avance medio, en riesgo y con cuota vencida, con
 * las reglas de `/avance` y `/cartera`, y solo lo que quien mira puede ver.
 * SSOT: features/cohorts/server/cohort-overview.service.ts.
 */

const mockEnrollments = jest.fn();
const mockProgress = jest.fn();
const mockBilling = jest.fn();
jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({
  createTenantClient: () => ({ enrollment: { findMany: mockEnrollments } }),
}));
jest.mock('@/features/cohorts/server/progress.service', () => ({
  progressByEnrollment: (...args: unknown[]) => mockProgress(...args),
}));
jest.mock('@/features/billing/server/billing.service', () => ({
  listBilling: (...args: unknown[]) => mockBilling(...args),
}));

import { cohortOverviews } from '@/features/cohorts/server/cohort-overview.service';

const NOW = new Date('2026-12-07T12:00:00.000Z');
const BASE = { institutionId: 'inst-1', cohortIds: ['c1', 'c2', 'c3'], now: NOW };

beforeEach(() => {
  jest.clearAllMocks();
  mockEnrollments.mockResolvedValue([
    { id: 'e1', cohortId: 'c1' },
    { id: 'e2', cohortId: 'c1' },
    { id: 'e3', cohortId: 'c2' },
  ]);
  mockProgress.mockResolvedValue(
    new Map([
      ['e1', { evidenceCompleted: 2, assigned: 4, atRisk: true }],
      ['e2', { evidenceCompleted: 4, assigned: 4, atRisk: false }],
      ['e3', { evidenceCompleted: 0, assigned: 0, atRisk: true }],
    ])
  );
  mockBilling.mockResolvedValue([
    { cohortId: 'c1', status: 'OVERDUE' },
    { cohortId: 'c1', status: 'CURRENT' },
    { cohortId: 'c2', status: 'OVERDUE' },
    { cohortId: 'c2', status: 'OVERDUE' },
  ]);
});

it('la media de completados sobre asignados, los que están en riesgo y los que deben', async () => {
  const out = await cohortOverviews({ ...BASE, progress: true, billing: true });
  // c1: (2/4 + 4/4) / 2 = 75 %; c2: sin temas asignados cuenta 0, como en `/avance`.
  expect(out.get('c1')).toEqual({ average: 75, atRisk: 1, overdue: 1 });
  expect(out.get('c2')).toEqual({ average: 0, atRisk: 1, overdue: 2 });
  // Sin matrículas: sin media, pero cero en riesgo y cero vencidas.
  expect(out.get('c3')).toEqual({ average: null, atRisk: 0, overdue: 0 });
  expect(mockEnrollments).toHaveBeenCalledWith({
    where: { cohortId: { in: ['c1', 'c2', 'c3'] }, isPreview: false },
    select: { id: true, cohortId: true },
  });
  expect(mockProgress).toHaveBeenCalledTimes(1);
  expect(mockBilling).toHaveBeenCalledTimes(1);
});

it('sin permiso de avance no lo calcula; sin el de cartera, no la consulta', async () => {
  const onlyBilling = await cohortOverviews({ ...BASE, progress: false, billing: true });
  expect(onlyBilling.get('c1')).toEqual({ average: null, atRisk: null, overdue: 1 });
  expect(mockProgress).not.toHaveBeenCalled();

  jest.clearAllMocks();
  const onlyProgress = await cohortOverviews({ ...BASE, progress: true, billing: false });
  expect(onlyProgress.get('c1')).toEqual({ average: 75, atRisk: 1, overdue: null });
  expect(mockBilling).not.toHaveBeenCalled();
});

it('sin ninguno de los dos, o sin cohortes, no consulta nada', async () => {
  const out = await cohortOverviews({ ...BASE, progress: false, billing: false });
  expect(out.get('c2')).toEqual({ average: null, atRisk: null, overdue: null });
  await cohortOverviews({ ...BASE, cohortIds: [], progress: true, billing: true });
  expect(mockEnrollments).not.toHaveBeenCalled();
  expect(mockBilling).not.toHaveBeenCalled();
});
