/** @jest-environment node */
/** «Seguir con mi bachillerato» (17/12). SSOT: features/learn/server/continue.service.ts. */

const db = {
  person: { update: jest.fn(), findFirst: jest.fn(), findFirstOrThrow: jest.fn() },
  enrollment: { findFirst: jest.fn(), update: jest.fn() },
  installment: { findFirst: jest.fn() },
  auditLog: { create: jest.fn() },
  cohort: { findFirst: jest.fn() },
  accessRequest: { findFirst: jest.fn(), update: jest.fn() },
};
const mockConversation = { updateMany: jest.fn() };
const mockOpen = jest.fn();
const mockEnroll = jest.fn();
const mockCheckout = jest.fn();
const mockPrice = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({
  createTenantClient: () => db,
  get prisma() {
    return { conversation: mockConversation };
  },
}));
jest.mock('@/features/requests/server/requests.service', () => ({
  openEnrollRequest: (...a: unknown[]) => mockOpen(...a),
}));
jest.mock('@/features/cohorts/server/enrollments.service', () => ({
  enrollPerson: (...a: unknown[]) => mockEnroll(...a),
}));
jest.mock('@/features/billing/server/component-charge.service', () => ({
  componentCheckout: (...a: unknown[]) => mockCheckout(...a),
}));
jest.mock('@/features/billing/server/prices.service', () => ({
  currentPriceFor: (...a: unknown[]) => mockPrice(...a),
}));
jest.mock('@/lib/billing/bold', () => ({ isBoldConfigured: () => true }));

import {
  bachilleratoOfferOf,
  linkChatByRequestCode,
  payToContinue,
  requestToContinue,
} from '@/features/learn/server/continue.service';
import { continueMessage } from '@/features/learn/continue-message';

const NOW = new Date('2026-12-17T15:00:00.000Z');
const BASE = { institutionId: 'inst-1', personId: 'p-1', lastApprovedGrade: 9, now: NOW };
const modules = Array.from({ length: 10 }, (_, i) => ({
  id: `m-${i + 1}`,
  name: `Componente ${i + 1}`,
  position: i + 1,
}));

beforeEach(() => {
  jest.clearAllMocks();
  db.person.update.mockResolvedValue({
    givenName: 'Ana',
    familyName: 'Pérez',
    code: 'PER-0042',
    email: 'ana@x.co',
  });
  db.enrollment.findFirst.mockResolvedValue(null);
  db.cohort.findFirst.mockResolvedValue({
    id: 'c-1',
    code: 'BACH-2026',
    program: { id: 'prog-1', name: 'Bachillerato por ciclos', modules },
  });
  db.accessRequest.findFirst.mockResolvedValue(null);
  mockOpen.mockResolvedValue({ id: 'cmxreq0000000000000000001', already: false });
});

describe('requestToContinue', () => {
  it('guarda el grado y pide matrícula por el componente que le toca', async () => {
    const result = await requestToContinue(BASE);
    expect(db.person.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { lastApprovedGrade: 9 } })
    );
    expect(mockOpen).toHaveBeenCalledWith(
      expect.objectContaining({ personId: 'p-1', cohortId: 'c-1', moduleId: 'm-5' })
    );
    expect(result).toMatchObject({
      requestId: 'cmxreq0000000000000000001',
      route: { startGrade: 10, components: 6, fromComponent: 5 },
      code: 'PER-0042',
    });
  });

  it('si ya pidió, cambia el componente de esa solicitud y no abre otra', async () => {
    db.accessRequest.findFirst.mockResolvedValue({ id: 'r-1', moduleId: 'm-5' });
    await requestToContinue({ ...BASE, lastApprovedGrade: 7 });
    expect(db.accessRequest.update).toHaveBeenCalledWith({
      where: { id: 'r-1' },
      data: { moduleId: 'm-3' },
    });
    expect(mockOpen).not.toHaveBeenCalled();
  });

  it('sin cohorte abierta o ya estudiando el bachillerato, guarda el grado sin solicitud', async () => {
    db.cohort.findFirst.mockResolvedValue(null);
    expect((await requestToContinue(BASE)).requestId).toBeNull();
    db.enrollment.findFirst.mockResolvedValue({ id: 'e-1' });
    expect((await requestToContinue(BASE)).requestId).toBeNull();
    expect(mockOpen).not.toHaveBeenCalled();
    expect(db.person.update).toHaveBeenCalledTimes(2);
  });
});

describe('linkChatByRequestCode', () => {
  const args = {
    institutionId: 'inst-1',
    conversationId: 'conv-1',
    from: '573001234567',
    at: NOW,
  };

  it('con el código de una solicitud de matrícula abierta, enlaza el chat a esa persona', async () => {
    db.accessRequest.findFirst.mockResolvedValue({
      id: 'cmxreq0000000000000000001',
      personId: 'p-1',
    });
    mockConversation.updateMany.mockResolvedValue({ count: 1 });
    const text = 'Hola… · Solicitud cmxreq0000000000000000001';
    await expect(linkChatByRequestCode({ ...args, text })).resolves.toBe(true);
    expect(db.accessRequest.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'cmxreq0000000000000000001', kind: 'ENROLL', status: 'PENDING' },
      })
    );
    expect(mockConversation.updateMany).toHaveBeenCalledWith({
      where: { id: 'conv-1', institutionId: 'inst-1', personId: null },
      data: { personId: 'p-1' },
    });
  });

  it('sin código o con uno que no es de matrícula, no enlaza', async () => {
    await expect(linkChatByRequestCode({ ...args, text: 'Hola' })).resolves.toBe(false);
    db.accessRequest.findFirst.mockResolvedValue(null);
    await expect(
      linkChatByRequestCode({ ...args, text: 'cmxreq0000000000000000001' })
    ).resolves.toBe(false);
    expect(mockConversation.updateMany).not.toHaveBeenCalled();
  });
});

it('el mensaje lleva su grado, su ruta, su correo, su código y el de la solicitud', () => {
  const text = continueMessage({
    givenName: 'Ana',
    lastApprovedGrade: 9,
    route: { startGrade: 10, components: 6, fromComponent: 5 },
    email: 'ana@x.co',
    code: 'PER-0042',
    requestId: 'cmxreq0000000000000000001',
  });
  expect(text).toContain('Aprobé 9.º: empiezo en 10.º con 6 componentes.');
  expect(text).toContain('ana@x.co · PER-0042 · Solicitud cmxreq0000000000000000001');
});

describe('«Tu bachillerato»', () => {
  const ADULT = new Date('1990-01-01T00:00:00.000Z');
  const student = (grade: number | null, birthDate: Date | null, roles = ['STUDENT']) => ({
    lastApprovedGrade: grade,
    birthDate,
    memberships: roles.map((role) => ({ role })),
  });
  beforeEach(() => {
    db.person.findFirst.mockResolvedValue(student(9, ADULT));
    db.installment.findFirst.mockResolvedValue(null);
    db.person.findFirstOrThrow.mockResolvedValue({ email: 'ana@x.co', documentNumber: null });
    mockPrice.mockResolvedValue({ period: 'PER_MODULE', amount: 95000 });
    mockEnroll.mockResolvedValue({ enrollmentId: 'e-9', warning: null });
    mockCheckout.mockResolvedValue({ url: 'https://bold.co/pay/1' });
  });
  const args = { institutionId: 'inst-1', personId: 'p-1', now: NOW };

  it('muestra los componentes de su ruta y el precio del siguiente', async () => {
    const offer = await bachilleratoOfferOf(args);
    expect(offer?.components.map((c) => c.position)).toEqual([5, 6, 7, 8, 9, 10]);
    expect(offer).toMatchObject({ lastApprovedGrade: 9, isMinor: false, price: 95000 });
  });

  it('a un menor no le ofrece pagar; sin grado no hay componentes; cursándolo, nada', async () => {
    db.person.findFirst.mockResolvedValue(student(9, new Date('2009-06-01T00:00:00.000Z')));
    expect(await bachilleratoOfferOf(args)).toMatchObject({
      isMinor: true,
      price: null,
      payBlock: 'MINOR',
    });
    db.person.findFirst.mockResolvedValue(student(null, ADULT));
    expect(await bachilleratoOfferOf(args)).toMatchObject({ components: [], route: null });
    db.enrollment.findFirst.mockResolvedValue({ id: 'e-1' });
    expect(await bachilleratoOfferOf(args)).toBeNull();
  });

  it('pagar matricula desde el siguiente componente y devuelve el link de Bold', async () => {
    await expect(payToContinue({ ...args, origin: 'https://x.co' })).resolves.toEqual({
      url: 'https://bold.co/pay/1',
    });
    expect(mockEnroll).toHaveBeenCalledWith(
      expect.objectContaining({ cohortId: 'c-1', personHandle: 'ana@x.co', startsAtModule: 5 })
    );
    expect(mockCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ enrollmentId: 'e-9', moduleId: 'm-5', delivery: 'redirect' })
    );
  });

  it('si el link no sale, retira la matrícula: no queda un componente abierto sin pagar', async () => {
    mockCheckout.mockRejectedValue(new Error('bold'));
    await expect(payToContinue({ ...args, origin: 'https://x.co' })).rejects.toThrow('bold');
    expect(db.enrollment.update).toHaveBeenCalledWith({
      where: { id: 'e-9' },
      data: expect.objectContaining({ status: 'WITHDRAWN' }),
    });
  });

  it('sin precio en línea no matricula', async () => {
    mockPrice.mockResolvedValue(null);
    await expect(payToContinue({ ...args, origin: 'https://x.co' })).rejects.toThrow('tutor');
    expect(mockEnroll).not.toHaveBeenCalled();
  });

  it('sin fecha de nacimiento o retirada antes por el equipo, solo tutor; del equipo, nada', async () => {
    db.person.findFirst.mockResolvedValue(student(9, null));
    expect(await bachilleratoOfferOf(args)).toMatchObject({
      payBlock: 'NO_BIRTH_DATE',
      price: null,
    });
    db.person.findFirst.mockResolvedValue(student(9, ADULT));
    db.enrollment.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ withdrawReason: 'Retiro voluntario' });
    expect(await bachilleratoOfferOf(args)).toMatchObject({ payBlock: 'PREVIOUS', price: null });
    db.person.findFirst.mockResolvedValue(student(9, ADULT, ['STUDENT', 'ADMIN']));
    expect(await bachilleratoOfferOf(args)).toBeNull();
  });

  it('quien ya terminó el bachillerato no lo vuelve a ver', async () => {
    await bachilleratoOfferOf(args);
    expect(db.enrollment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { in: ['ACTIVE', 'COMPLETED'] } }),
      })
    );
  });

  it('un intento que no llegó a Bold se reactiva al reintentar, sin matricular otra vez', async () => {
    db.enrollment.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ withdrawReason: 'No se generó el link de pago' })
      .mockResolvedValueOnce({ id: 'e-old' });
    db.enrollment.update.mockResolvedValue({ id: 'e-old' });
    await payToContinue({ ...args, origin: 'https://x.co' });
    expect(mockEnroll).not.toHaveBeenCalled();
    expect(db.enrollment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'e-old' },
        data: expect.objectContaining({ status: 'ACTIVE', startsAtModule: 5 }),
      })
    );
    expect(mockCheckout).toHaveBeenCalledWith(expect.objectContaining({ enrollmentId: 'e-old' }));
  });

  it('si la cuota ya se creó y falla Bold, la matrícula se queda: el componente sigue bloqueado', async () => {
    mockCheckout.mockRejectedValue(new Error('bold'));
    db.installment.findFirst.mockResolvedValue({ id: 'i-1' });
    await expect(payToContinue({ ...args, origin: 'https://x.co' })).rejects.toThrow('bold');
    expect(db.enrollment.update).not.toHaveBeenCalled();
  });
});
