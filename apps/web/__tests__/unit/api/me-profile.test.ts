/** @jest-environment node */
/** GET /api/me/profile (30/11): el Perfil de la app. */

const mockPerson = jest.fn();
const mockEnrollments = jest.fn();

jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/lib/db/tenant', () => ({
  createTenantClient: jest.fn(() => ({
    person: { findUniqueOrThrow: mockPerson },
    enrollment: { findMany: mockEnrollments },
  })),
}));

import { NextRequest } from 'next/server';
import { getRequestContext, type RequestContext } from '@/lib/authz/request-context';
import { GET } from '@/app/api/me/profile/route';

const context = getRequestContext as jest.MockedFunction<typeof getRequestContext>;

const ctx = (person: unknown) =>
  ({
    institution: {
      id: 'inst-1',
      slug: 'alba',
      name: 'ALBA',
      supportEmail: 'hola@alba.co',
      supportPhone: '573001112233',
      dataPolicyVersion: '1',
      settings: null,
    },
    person,
    capabilities: new Map(),
    accountStatusByEnrollment: new Map(),
    requestId: 'req-1',
  }) as unknown as RequestContext;

const call = async () => {
  const res = await GET(new NextRequest(new URL('/api/me/profile', 'http://localhost')));
  // La respuesta va en `{ data }` (lib/http/api-handler.ts).
  return { status: res.status, body: (await res.json()).data };
};

beforeEach(() => {
  jest.clearAllMocks();
  mockPerson.mockResolvedValue({
    code: 'PER-0142',
    givenName: 'Laura',
    familyName: 'Gómez',
    documentType: 'CC',
    documentNumber: '1012344521',
    birthDate: new Date('1990-03-14T00:00:00.000Z'),
    email: 'laura@correo.com',
    phone: '573001112233',
  });
  mockEnrollments.mockResolvedValue([
    {
      id: 'e-1',
      status: 'ACTIVE',
      accessUntil: new Date('2027-06-30T00:00:00.000Z'),
      cohort: { name: 'C5-2026-03', program: { name: 'Bachillerato por ciclos' } },
    },
  ]);
});

describe('GET /api/me/profile', () => {
  it('says who asks, without the whole document number', async () => {
    context.mockResolvedValue(ctx({ id: 'p-1' }));
    const { status, body } = await call();
    expect(status).toBe(200);
    expect(body.person).toEqual({
      code: 'PER-0142',
      givenName: 'Laura',
      familyName: 'Gómez',
      documentType: 'CC',
      documentLast4: '4521',
      birthDate: '1990-03-14',
      email: 'laura@correo.com',
      phone: '573001112233',
    });
    expect(JSON.stringify(body)).not.toContain('1012344521');
    expect(body.enrollments).toEqual([
      {
        id: 'e-1',
        programName: 'Bachillerato por ciclos',
        cohortName: 'C5-2026-03',
        status: 'ACTIVE',
        accessUntil: '2027-06-30',
      },
    ]);
    expect(body.support).toEqual({ phone: '573001112233', email: 'hola@alba.co' });
  });

  it('only reads the person who asks', async () => {
    context.mockResolvedValue(ctx({ id: 'p-1' }));
    await call();
    expect(mockPerson).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'p-1' } }));
    expect(mockEnrollments).toHaveBeenCalledWith(
      expect.objectContaining({ where: { studentId: 'p-1' } })
    );
  });

  it('leaves out what is not there', async () => {
    context.mockResolvedValue(ctx({ id: 'p-1' }));
    mockPerson.mockResolvedValue({
      code: 'PER-0001',
      givenName: 'Ana',
      familyName: 'Ruiz',
      documentType: null,
      documentNumber: null,
      birthDate: null,
      email: null,
      phone: null,
    });
    const { body } = await call();
    expect(body.person.documentLast4).toBeNull();
    expect(body.person.birthDate).toBeNull();
  });

  it('answers 401 without a session', async () => {
    context.mockResolvedValue(ctx(null));
    const { status } = await call();
    expect(status).toBe(401);
  });
});
