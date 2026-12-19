/** @jest-environment node */
/**
 * Lo que la app lee para «Tu bachillerato», pedir habilitación y los exámenes (18/12): siempre de
 * quien pregunta, con el `personId` de la sesión.
 */

import { NextRequest } from 'next/server';

const mockOffer = jest.fn();
const mockPending = jest.fn();
const mockAssessment = jest.fn();
const mockAttempt = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/lib/whatsapp/cloud-api', () => ({ businessPhone: () => '573001112233' }));
jest.mock('@/features/learn/server/continue.service', () => ({
  bachilleratoOfferOf: (...a: unknown[]) => mockOffer(...a),
  requestToContinue: jest.fn(),
  setLastApprovedGrade: jest.fn(),
}));
jest.mock('@/features/requests/server/requests.service', () => ({
  listMyPendingRequests: (...a: unknown[]) => mockPending(...a),
  requestUnlock: jest.fn(),
}));
jest.mock('@/features/billing/server/component-charge.service', () => ({
  componentCheckout: jest.fn(),
}));
jest.mock('@/features/learn/server/attempt.service', () => ({
  getAssessmentForStudent: (...a: unknown[]) => mockAssessment(...a),
  getAttemptForStudent: (...a: unknown[]) => mockAttempt(...a),
  saveAnswers: jest.fn(),
}));

import { getRequestContext } from '@/lib/authz/request-context';
import { GET as getOffer } from '@/app/api/learn/continue/route';
import { GET as getRequest } from '@/app/api/learn/enrollments/[enrollmentId]/modules/[moduleId]/request/route';
import { GET as getAssessment } from '@/app/api/learn/assessments/[assignmentId]/route';
import { GET as getAttempt } from '@/app/api/learn/attempts/[attemptId]/route';

const mockContext = getRequestContext as jest.Mock;
const student = (caps: string[]) => ({
  institution: { id: 'inst-1', supportPhone: null },
  person: { id: 'p-1' },
  capabilities: new Map(caps.map((c) => [c, [{ institution: true }]])),
});
const req = (path: string) => new NextRequest(new URL(path, 'http://localhost'));
const params = (p: Record<string, string>) => ({ params: Promise.resolve(p) });
const data = async (res: Response) => (await res.json()).data;

beforeEach(() => jest.clearAllMocks());

describe('GET /api/learn/continue', () => {
  it('«Tu bachillerato» de quien pregunta', async () => {
    mockContext.mockResolvedValue(student(['score.read.own']));
    mockOffer.mockResolvedValue({ cohortId: 'c-1', components: [] });
    const res = await getOffer(req('/api/learn/continue'));
    expect(await data(res)).toEqual({ offer: { cohortId: 'c-1', components: [] } });
    expect(mockOffer).toHaveBeenCalledWith({ institutionId: 'inst-1', personId: 'p-1' });
  });

  it('sin la capacidad: 403', async () => {
    mockContext.mockResolvedValue(student([]));
    expect((await getOffer(req('/api/learn/continue'))).status).toBe(403);
    expect(mockOffer).not.toHaveBeenCalled();
  });
});

describe('GET …/modules/[moduleId]/request', () => {
  it('cuándo lo pidió, si sigue abierta; si no, nulo', async () => {
    mockContext.mockResolvedValue(student([]));
    mockPending.mockResolvedValue({
      enroll: {},
      unlock: { 'e-1:m-2': '2026-12-18T10:00:00.000Z' },
    });
    const path = '/api/learn/enrollments/e-1/modules/m-2/request';
    expect(
      await data(await getRequest(req(path), params({ enrollmentId: 'e-1', moduleId: 'm-2' })))
    ).toEqual({
      requestedAt: '2026-12-18T10:00:00.000Z',
    });
    expect(
      await data(await getRequest(req(path), params({ enrollmentId: 'e-1', moduleId: 'm-3' })))
    ).toEqual({
      requestedAt: null,
    });
    expect(mockPending).toHaveBeenCalledWith({ institutionId: 'inst-1', personId: 'p-1' });
  });
});

describe('GET /api/learn/assessments/[assignmentId]', () => {
  it('la vista del examen sin la ruta, con el WhatsApp del negocio', async () => {
    mockContext.mockResolvedValue(student(['assessment.take']));
    mockAssessment.mockResolvedValue({
      gate: null,
      assessment: { title: 'Final' },
      active: null,
      attempts: [],
      cannotStart: null,
      blocked: false,
      attemptRequest: null,
      route: [{}],
      navigation: { previous: null, next: null },
    });
    const res = await getAssessment(
      req('/api/learn/assessments/a-1'),
      params({ assignmentId: 'a-1' })
    );
    expect(await data(res)).toEqual({
      gate: null,
      assessment: { title: 'Final' },
      active: null,
      attempts: [],
      cannotStart: null,
      blocked: false,
      attemptRequest: null,
      navigation: { previous: null, next: null },
      phone: '573001112233',
    });
    expect(mockAssessment).toHaveBeenCalledWith({
      institutionId: 'inst-1',
      personId: 'p-1',
      assignmentId: 'a-1',
    });
  });

  it('uno que no es suyo: 404', async () => {
    mockContext.mockResolvedValue(student(['assessment.take']));
    mockAssessment.mockResolvedValue({
      gate: { kind: 'NOT_ASSIGNED' },
      assessment: null,
      route: [],
    });
    const res = await getAssessment(
      req('/api/learn/assessments/a-9'),
      params({ assignmentId: 'a-9' })
    );
    expect(res.status).toBe(404);
  });
});

describe('GET /api/learn/attempts/[attemptId]', () => {
  it('el intento de quien pregunta', async () => {
    mockContext.mockResolvedValue(student(['assessment.take']));
    mockAttempt.mockResolvedValue({ id: 't-1', status: 'IN_PROGRESS' });
    const res = await getAttempt(req('/api/learn/attempts/t-1'), params({ attemptId: 't-1' }));
    expect(await data(res)).toEqual({ id: 't-1', status: 'IN_PROGRESS' });
    expect(mockAttempt).toHaveBeenCalledWith({
      institutionId: 'inst-1',
      personId: 'p-1',
      attemptId: 't-1',
    });
  });

  it('sin assessment.take: 403', async () => {
    mockContext.mockResolvedValue(student([]));
    const res = await getAttempt(req('/api/learn/attempts/t-1'), params({ attemptId: 't-1' }));
    expect(res.status).toBe(403);
  });
});
