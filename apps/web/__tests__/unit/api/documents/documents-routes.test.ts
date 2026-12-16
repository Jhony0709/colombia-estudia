/** @jest-environment node */
/** `/api/documents` para la app (15/12): la lista con `?personId=` y la URL con `?as=url`. */

import { NextRequest } from 'next/server';

const mockList = jest.fn();
const mockOwner = jest.fn();
const mockReadUrl = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/features/people/server/documents.service', () => ({
  listPersonDocuments: (...a: unknown[]) => mockList(...a),
  addPersonDocument: jest.fn(),
  deletePersonDocument: jest.fn(),
  documentOwner: (...a: unknown[]) => mockOwner(...a),
  documentReadUrl: (...a: unknown[]) => mockReadUrl(...a),
}));

import { getRequestContext } from '@/lib/authz/request-context';
import { GET as list } from '@/app/api/documents/route';
import { GET as open } from '@/app/api/documents/[documentId]/route';

const mockContext = getRequestContext as jest.Mock;
const me = { institution: { id: 'inst-1' }, person: { id: 'per-1' }, capabilities: new Map() };
const req = (path: string) => new NextRequest(new URL(path, 'http://localhost'));

beforeEach(() => {
  jest.clearAllMocks();
  mockContext.mockResolvedValue(me);
});

it('la persona lista los suyos; los de otra, 403', async () => {
  mockList.mockResolvedValue([{ id: 'd-1' }]);
  const res = await list(req('/api/documents?personId=per-1'), { params: Promise.resolve({}) });
  expect(res.status).toBe(200);
  expect((await res.json()).data).toEqual([{ id: 'd-1' }]);
  expect(mockList).toHaveBeenCalledWith({ institutionId: 'inst-1', personId: 'per-1' });

  const other = await list(req('/api/documents?personId=per-2'), { params: Promise.resolve({}) });
  expect(other.status).toBe(403);
});

it('`?as=url` da la URL firmada en JSON; sin él, redirige', async () => {
  mockOwner.mockResolvedValue('per-1');
  mockReadUrl.mockResolvedValue('https://storage.test/signed/d.pdf');
  const params = { params: Promise.resolve({ documentId: 'd-1' }) };

  const json = await open(req('/api/documents/d-1?as=url'), params);
  expect((await json.json()).data).toEqual({ url: 'https://storage.test/signed/d.pdf' });
  expect(json.headers.get('cache-control')).toBe('private, no-store');

  const redirect = await open(req('/api/documents/d-1'), params);
  expect(redirect.status).toBe(302);
});
