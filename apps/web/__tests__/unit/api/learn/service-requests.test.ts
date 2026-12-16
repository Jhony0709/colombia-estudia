/** @jest-environment node */
/** GET /api/learn/service-requests (15/12): los trámites propios, para la app. */

import { NextRequest } from 'next/server';

const mockList = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/features/requests/server/service-requests.service', () => ({
  createServiceRequest: jest.fn(),
  listMyServiceRequests: (...a: unknown[]) => mockList(...a),
}));

import { getRequestContext } from '@/lib/authz/request-context';
import { GET } from '@/app/api/learn/service-requests/route';

const mockContext = getRequestContext as jest.Mock;
const req = () => new NextRequest(new URL('/api/learn/service-requests', 'http://localhost'));
const params = { params: Promise.resolve({}) };

beforeEach(() => jest.clearAllMocks());

it('con matrícula, los suyos', async () => {
  mockContext.mockResolvedValue({
    institution: { id: 'inst-1' },
    person: { id: 'per-1' },
    capabilities: new Map([['score.read.own', [{ enrollmentId: 'e-1' }]]]),
  });
  mockList.mockResolvedValue([{ id: 'r-1', code: 'SOL-0001' }]);
  const res = await GET(req(), params);
  expect(res.status).toBe(200);
  expect((await res.json()).data).toEqual([{ id: 'r-1', code: 'SOL-0001' }]);
  expect(mockList).toHaveBeenCalledWith({ institutionId: 'inst-1', personId: 'per-1' });
});

it('sin matrícula, 403', async () => {
  mockContext.mockResolvedValue({
    institution: { id: 'inst-1' },
    person: { id: 'per-1' },
    capabilities: new Map(),
  });
  expect((await GET(req(), params)).status).toBe(403);
  expect(mockList).not.toHaveBeenCalled();
});
