/** @jest-environment node */
/** POST /api/auth/register, registro corto (17/12). SSOT: app/api/auth/register/route.ts. */

import { NextRequest } from 'next/server';

const mockRegister = jest.fn();
const mockSignIn = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/features/auth/server/registration.service', () => ({
  registerPerson: (...a: unknown[]) => mockRegister(...a),
}));
jest.mock('@/lib/auth/supabase-server', () => ({
  createServerSupabaseClient: jest.fn(async () => ({
    auth: { signInWithPassword: (...a: unknown[]) => mockSignIn(...a) },
  })),
}));
jest.mock('@/lib/authz/institution-cache', () => ({
  resolveInstitutionBySlug: jest.fn(async () => ({ id: 'inst-1' })),
}));

import { POST } from '@/app/api/auth/register/route';

const BODY = {
  givenName: 'Ana',
  familyName: 'Pérez',
  email: 'ana@example.com',
  phone: '300 123 4567',
  birthDate: '1990-05-01',
  lastApprovedGrade: 9,
  password: 'una-contraseña-larga',
  acceptsDataPolicy: true,
};
let ip = 0;
const req = (body: unknown) =>
  new NextRequest(new URL('/api/auth/register', 'http://localhost'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.0.0.${++ip}` },
    body: JSON.stringify(body),
  });
const params = { params: Promise.resolve({}) };

beforeEach(() => {
  jest.clearAllMocks();
  mockRegister.mockResolvedValue({
    email: 'ana@example.com',
    personId: 'p-1',
    isMinor: false,
    enrollment: { status: 'NO_INTRO_COHORT' },
  });
  mockSignIn.mockResolvedValue({ error: null });
});

it('crea la cuenta con la contraseña que eligió y entra con ella', async () => {
  const res = await POST(req(BODY), params);
  expect(res.status).toBe(200);
  const password = 'una-contraseña-larga';
  expect(mockRegister).toHaveBeenCalledWith(expect.objectContaining({ password }));
  expect(mockRegister).toHaveBeenCalledWith(
    expect.objectContaining({ lastApprovedGrade: 9, phone: '300 123 4567' })
  );
  expect(mockSignIn).toHaveBeenCalledWith({ email: 'ana@example.com', password });
});

it('acepta «no estoy seguro» y rechaza un grado fuera de la lista o sin celular', async () => {
  expect((await POST(req({ ...BODY, lastApprovedGrade: null }), params)).status).toBe(200);
  expect((await POST(req({ ...BODY, lastApprovedGrade: 11 }), params)).status).toBe(400);
  expect((await POST(req({ ...BODY, phone: '' }), params)).status).toBe(400);
  expect((await POST(req({ ...BODY, password: 'corta' }), params)).status).toBe(400);
});
