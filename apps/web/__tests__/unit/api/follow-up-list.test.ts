/** @jest-environment node */
/** GET /api/follow-up (15/12): la lista de `/seguimiento`, para la app. */

import { NextRequest } from 'next/server';

const mockList = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/features/people/server/inactivity.service', () => ({
  listInactiveStudents: (...a: unknown[]) => mockList(...a),
}));

import { getRequestContext } from '@/lib/authz/request-context';
import { GET } from '@/app/api/follow-up/route';

const mockContext = getRequestContext as jest.Mock;
const req = () => new NextRequest(new URL('/api/follow-up', 'http://localhost'));
const params = { params: Promise.resolve({}) };

it('con cohort.manage, la lista; sin ella, 403', async () => {
  mockContext.mockResolvedValue({
    institution: { id: 'inst-1' },
    person: { id: 'staff-1' },
    capabilities: new Map([['cohort.manage', [{ institution: true }]]]),
  });
  mockList.mockResolvedValue({ rows: [], total: 0, mail: true, whatsapp: false });
  const res = await GET(req(), params);
  expect((await res.json()).data).toEqual({ rows: [], total: 0, mail: true, whatsapp: false });
  expect(mockList).toHaveBeenCalledWith({ institutionId: 'inst-1' });

  mockContext.mockResolvedValue({
    institution: { id: 'inst-1' },
    person: { id: 'p' },
    capabilities: new Map(),
  });
  expect((await GET(req(), params)).status).toBe(403);
});
