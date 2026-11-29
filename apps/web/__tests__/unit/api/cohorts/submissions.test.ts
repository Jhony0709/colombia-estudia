/** @jest-environment node */
/**
 * Las entregas para la app (29/11): la bandeja de todas las cohortes y el detalle de una.
 */

import { NextRequest } from 'next/server';

const mockList = jest.fn();
const mockGet = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/features/cohorts/server/submissions.service', () => ({
  SUBMISSION_STATUSES: ['SUBMITTED', 'RETURNED', 'APPROVED'],
  listSubmissions: (...args: unknown[]) => mockList(...args),
  getSubmission: (...args: unknown[]) => mockGet(...args),
  reviewSubmission: jest.fn(),
}));

import { getRequestContext } from '@/lib/authz/request-context';
import { GET as LIST } from '@/app/api/cohorts/submissions/route';
import { GET as DETAIL } from '@/app/api/cohorts/[cohortId]/submissions/[submissionId]/route';

const mockContext = getRequestContext as jest.Mock;
const request = (path: string) => new NextRequest(new URL(path, 'http://localhost'));
const none = { params: Promise.resolve({}) };
const one = { params: Promise.resolve({ cohortId: 'c-1', submissionId: 's-1' }) };
const as = (capability: string) =>
  mockContext.mockResolvedValue({
    institution: { id: 'inst-1' },
    person: { id: 'p-1' },
    capabilities: new Map([[capability, [{ institution: true }]]]),
  });

beforeEach(() => {
  jest.clearAllMocks();
  as('assessment.grade');
});

describe('GET /api/cohorts/submissions', () => {
  it('lists what is waiting for review, across cohorts and capped', async () => {
    mockList.mockResolvedValue([{ id: 's-1' }]);
    const res = await LIST(request('/api/cohorts/submissions'), none);
    expect((await res.json()).data).toEqual([{ id: 's-1' }]);
    expect(mockList).toHaveBeenCalledWith({
      institutionId: 'inst-1',
      cohortId: null,
      status: 'SUBMITTED',
      lessonId: null,
      limit: 100,
    });
  });

  it('filters by the state asked for', async () => {
    mockList.mockResolvedValue([]);
    await LIST(request('/api/cohorts/submissions?estado=returned'), none);
    expect(mockList).toHaveBeenCalledWith(expect.objectContaining({ status: 'RETURNED' }));
  });

  it('is not for who cannot grade', async () => {
    as('people.manage');
    const res = await LIST(request('/api/cohorts/submissions'), none);
    expect(res.status).toBe(403);
    expect(mockList).not.toHaveBeenCalled();
  });
});

describe('GET /api/cohorts/[cohortId]/submissions/[submissionId]', () => {
  it('returns the submission of that cohort', async () => {
    mockGet.mockResolvedValue({ id: 's-1', answers: [] });
    const res = await DETAIL(request('/api/cohorts/c-1/submissions/s-1'), one);
    expect((await res.json()).data).toEqual({ id: 's-1', answers: [] });
    expect(mockGet).toHaveBeenCalledWith({
      institutionId: 'inst-1',
      cohortId: 'c-1',
      submissionId: 's-1',
    });
  });

  it('answers 404 when it is not there', async () => {
    mockGet.mockResolvedValue(null);
    const res = await DETAIL(request('/api/cohorts/c-1/submissions/s-1'), one);
    expect(res.status).toBe(404);
  });
});
