/** @jest-environment node */
/**
 * Trámites con pago (14/12): certificado de estudios y grado, con su cuota, su código y su plazo.
 * SSOT: reference/04-business-logic/acceso-y-cartera.md §3, «Trámites con pago».
 */

const tx = {
  paymentPlan: { create: jest.fn(), update: jest.fn() },
  installment: { findFirst: jest.fn(), create: jest.fn(), updateMany: jest.fn() },
  serviceRequest: { create: jest.fn(), updateMany: jest.fn() },
  auditLog: { create: jest.fn() },
};
const tenant = {
  person: { findFirst: jest.fn() },
  enrollment: { findFirst: jest.fn(), findMany: jest.fn() },
  serviceRequest: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn() },
  $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
};
const mockLinkFor = jest.fn();
const mockNotify = jest.fn();
const mockNotifyMany = jest.fn();
const mockUnique = jest.fn(() => false);

jest.mock('@/lib/db/tenant', () => ({ createTenantClient: () => tenant }));
jest.mock('@/lib/db/errors', () => ({ isUniqueViolation: () => mockUnique() }));
jest.mock('@/features/billing/server/account.service', () => ({
  linkFor: (...a: unknown[]) => mockLinkFor(...a),
  pendingOf: (i: {
    amount: { toNumber(): number };
    payments: Array<{
      amount: { toNumber(): number };
      confirmedAt: Date | null;
      voidedAt: Date | null;
    }>;
  }) =>
    i.amount.toNumber() -
    i.payments
      .filter((p) => p.confirmedAt && !p.voidedAt)
      .reduce((sum, p) => sum + p.amount.toNumber(), 0),
  returnUrl: (origin: string, path: string) => (ref: string) => `${origin}${path}?pago=${ref}`,
}));
jest.mock('@/features/notifications/server/notifications.service', () => ({
  notify: (...a: unknown[]) => mockNotify(...a),
  notifyMany: (...a: unknown[]) => mockNotifyMany(...a),
  staffPersonIds: async () => ['ops1'],
}));

import {
  cancelServiceRequest,
  createServiceRequest,
  deliverServiceRequest,
  expireServiceRequests,
  markServiceRequestPaid,
  payServiceRequest,
} from '@/features/requests/server/service-requests.service';

const NOW = new Date('2026-12-14T15:00:00.000Z');
const decimal = (n: number) => ({ toNumber: () => n });
const enrollment = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  status: 'ACTIVE',
  isMinorAtEnrollment: false,
  paymentPlan: null,
  ...over,
});
const created = (over: Record<string, unknown> = {}) => ({
  id: 'sr1',
  code: 'SOL-0001',
  kind: 'STUDY_CERTIFICATE',
  status: 'AWAITING_PAYMENT',
  amount: decimal(11_000),
  details: { documentPlace: 'Medellín', reason: 'Trabajo' },
  expiresAt: new Date('2026-12-29T15:00:00.000Z'),
  createdAt: NOW,
  paidAt: null,
  deliveredAt: null,
  cancelledAt: null,
  cancelReason: null,
  installment: { amount: decimal(11_000), status: 'OPEN', payments: [] },
  ...over,
});
const base = {
  institutionId: 'i1',
  actorId: 'p1',
  personId: 'p1',
  now: NOW,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUnique.mockReturnValue(false);
  tenant.serviceRequest.findFirst.mockResolvedValue(null);
  tenant.person.findFirst.mockResolvedValue({ id: 'p1', givenName: 'Laura', familyName: 'Gómez' });
  tenant.enrollment.findMany.mockResolvedValue([enrollment()]);
  tx.paymentPlan.create.mockResolvedValue({ id: 'planN' });
  tx.installment.create.mockResolvedValue({ id: 'iN' });
  tx.serviceRequest.create.mockResolvedValue(created());
  mockLinkFor.mockResolvedValue({ url: 'https://bold/l', reference: 'ce-x' });
});

describe('createServiceRequest', () => {
  it('sin plan: un plan propio y una cuota que vence el día que se cancela; avisa al equipo', async () => {
    const out = await createServiceRequest({
      ...base,
      kind: 'STUDY_CERTIFICATE',
      details: { documentPlace: 'Medellín', reason: 'Trabajo' },
    });

    expect(tx.paymentPlan.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        enrollmentId: 'e1',
        payerType: 'PERSON',
        payerPersonId: 'p1',
        totalAmount: 11_000,
      }),
      select: { id: true },
    });
    expect(tx.installment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        paymentPlanId: 'planN',
        position: 1,
        amount: 11_000,
        dueOn: new Date('2026-12-29T00:00:00.000Z'),
        status: 'OPEN',
      }),
      select: { id: true },
    });
    expect(tx.serviceRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          kind: 'STUDY_CERTIFICATE',
          amount: 11_000,
          installmentId: 'iN',
          requestedById: 'p1',
          expiresAt: new Date('2026-12-29T15:00:00.000Z'),
          details: { documentPlace: 'Medellín', reason: 'Trabajo' },
        }),
      })
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ entity: 'service_request', action: 'created' }),
      })
    );
    expect(mockNotifyMany).toHaveBeenCalledWith(
      'i1',
      ['ops1'],
      expect.objectContaining({ type: 'service_request_created', title: 'Nuevo trámite: SOL-0001' })
    );
    expect(out).toMatchObject({ code: 'SOL-0001', created: true, payable: true, pending: 11_000 });
  });

  it('con plan propio: sube el total y agrega la cuota al final', async () => {
    tenant.enrollment.findMany.mockResolvedValue([
      enrollment({ paymentPlan: { id: 'plan1', payerType: 'PERSON', partnerId: null } }),
    ]);
    tx.installment.findFirst.mockResolvedValue({ position: 4 });
    await createServiceRequest({ ...base, kind: 'STUDY_CERTIFICATE' });
    expect(tx.paymentPlan.update).toHaveBeenCalledWith({
      where: { id: 'plan1' },
      data: { totalAmount: { increment: 11_000 } },
    });
    expect(tx.paymentPlan.create).not.toHaveBeenCalled();
    expect(tx.installment.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ position: 5 }) })
    );
  });

  it.each([
    ['un menor', enrollment({ isMinorAtEnrollment: true })],
    [
      'un plan de aliado',
      enrollment({ paymentPlan: { id: 'plan1', payerType: 'PARTNER', partnerId: 'a1' } }),
    ],
  ])('con %s no hay cuota ni plazo: el pago lo gestiona el equipo', async (_name, row) => {
    tenant.enrollment.findMany.mockResolvedValue([row]);
    await createServiceRequest({ ...base, kind: 'STUDY_CERTIFICATE' });
    expect(tx.installment.create).not.toHaveBeenCalled();
    expect(tx.serviceRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ installmentId: null, expiresAt: null }),
      })
    );
  });

  it('el certificado cuelga de la matrícula activa, aunque haya otra más reciente terminada', async () => {
    tenant.enrollment.findMany.mockResolvedValue([
      enrollment({ id: 'eDone', status: 'COMPLETED' }),
      enrollment({ id: 'eActive' }),
    ]);
    await createServiceRequest({ ...base, kind: 'STUDY_CERTIFICATE' });
    expect(tx.paymentPlan.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ enrollmentId: 'eActive' }) })
    );
    expect(tenant.enrollment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { studentId: 'p1', isPreview: false, cohort: { program: { pricing: 'PAID' } } },
      })
    );
  });

  it('el grado pide un bachillerato terminado; sin él, CONFLICT y nada se crea', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(null);
    await expect(createServiceRequest({ ...base, kind: 'GRADUATION' })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    expect(tenant.enrollment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'COMPLETED',
          isPreview: false,
          cohort: { program: { kind: 'BACHILLERATO' } },
        }),
      })
    );
    expect(tenant.$transaction).not.toHaveBeenCalled();
  });

  it('con uno abierto del mismo tipo devuelve ese y no cobra otra vez', async () => {
    tenant.serviceRequest.findFirst.mockResolvedValue(created());
    const out = await createServiceRequest({ ...base, kind: 'STUDY_CERTIFICATE' });
    expect(out).toMatchObject({ code: 'SOL-0001', created: false });
    expect(tenant.$transaction).not.toHaveBeenCalled();
    expect(mockNotifyMany).not.toHaveBeenCalled();
  });

  it('dos pedidos a la vez: el que choca devuelve el del otro', async () => {
    tenant.$transaction.mockRejectedValueOnce(new Error('P2002'));
    mockUnique.mockReturnValue(true);
    tenant.serviceRequest.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(created({ id: 'otro', code: 'SOL-0002' }));
    const out = await createServiceRequest({ ...base, kind: 'STUDY_CERTIFICATE' });
    expect(out).toMatchObject({ code: 'SOL-0002', created: false });
  });
});

describe('payServiceRequest', () => {
  const pay = (over: Record<string, unknown> = {}) =>
    payServiceRequest({
      institutionId: 'i1',
      personId: 'p1',
      requestId: 'sr1',
      delivery: 'redirect',
      email: null,
      origin: 'https://alba',
      now: NOW,
      ...over,
    });
  const row = (over: Record<string, unknown> = {}) => ({
    status: 'AWAITING_PAYMENT',
    installment: {
      id: 'iN',
      position: 2,
      status: 'OPEN',
      amount: decimal(350_000),
      payments: [{ amount: decimal(50_000), confirmedAt: NOW, voidedAt: null }],
    },
    ...over,
  });

  it('pide a Bold lo que falta de su cuota y vuelve a Constancias', async () => {
    tenant.serviceRequest.findFirst.mockResolvedValue(row());
    await expect(pay()).resolves.toEqual({
      url: 'https://bold/l',
      reference: 'ce-x',
      amount: 300_000,
    });
    expect(tenant.serviceRequest.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'sr1', personId: 'p1' } })
    );
    const call = mockLinkFor.mock.calls[0][0];
    expect(call).toMatchObject({ installment: { id: 'iN', position: 2 }, pending: 300_000 });
    expect(call.callbackUrl('r')).toBe('https://alba/aprender/certificados?pago=r');
  });

  it.each([
    ['ajeno', null, 'NOT_FOUND'],
    ['pagado', row({ status: 'PAID' }), 'CONFLICT'],
    ['sin cuota', row({ installment: null }), 'CONFLICT'],
  ])('no da link si es %s', async (_n, value, code) => {
    tenant.serviceRequest.findFirst.mockResolvedValue(value);
    await expect(pay()).rejects.toMatchObject({ code });
    expect(mockLinkFor).not.toHaveBeenCalled();
  });
});

describe('acciones del equipo', () => {
  const staff = (over: Record<string, unknown> = {}) => ({
    id: 'sr1',
    code: 'SOL-0001',
    kind: 'GRADUATION',
    status: 'AWAITING_PAYMENT',
    personId: 'p1',
    installmentId: 'iN',
    amount: decimal(350_000),
    installment: {
      id: 'iN',
      amount: decimal(350_000),
      status: 'OPEN',
      paymentPlanId: 'plan1',
      payments: [],
      paymentLinks: [],
    },
    ...over,
  });
  const args = { institutionId: 'i1', actorId: 'ops1', requestId: 'sr1', now: NOW };

  beforeEach(() => {
    tx.serviceRequest.updateMany.mockResolvedValue({ count: 1 });
    tx.installment.updateMany.mockResolvedValue({ count: 1 });
  });

  it('entregar: solo un pagado; avisa a la persona', async () => {
    tenant.serviceRequest.findFirst.mockResolvedValue(staff({ status: 'PAID' }));
    await expect(deliverServiceRequest(args)).resolves.toEqual({ status: 'DELIVERED' });
    expect(tx.serviceRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 'sr1', status: 'PAID' },
      data: { status: 'DELIVERED', deliveredAt: NOW, deliveredById: 'ops1' },
    });
    expect(mockNotify).toHaveBeenCalledWith(
      'i1',
      expect.objectContaining({ personId: 'p1', type: 'service_request_delivered' })
    );

    tx.serviceRequest.updateMany.mockResolvedValue({ count: 0 });
    await expect(deliverServiceRequest(args)).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('registrar el pago a mano: solo sin cuota', async () => {
    tenant.serviceRequest.findFirst.mockResolvedValue(staff());
    await expect(markServiceRequestPaid(args)).rejects.toMatchObject({ code: 'CONFLICT' });

    tenant.serviceRequest.findFirst.mockResolvedValue(
      staff({ installmentId: null, installment: null })
    );
    await expect(markServiceRequestPaid(args)).resolves.toEqual({ status: 'PAID' });
    expect(tx.serviceRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 'sr1', status: 'AWAITING_PAYMENT' },
      data: { status: 'PAID', paidAt: NOW },
    });
  });

  it('cancelar: anula la cuota, baja el total del plan, audita y avisa', async () => {
    tenant.serviceRequest.findFirst.mockResolvedValue(staff());
    await expect(cancelServiceRequest({ ...args, reason: 'Lo pidió por error' })).resolves.toEqual({
      status: 'CANCELLED',
    });
    expect(tx.installment.updateMany).toHaveBeenCalledWith({
      where: { id: 'iN', status: 'OPEN' },
      data: { status: 'VOID' },
    });
    expect(tx.paymentPlan.update).toHaveBeenCalledWith({
      where: { id: 'plan1' },
      data: { totalAmount: { decrement: expect.anything() } },
    });
    expect(mockNotify).toHaveBeenCalledWith(
      'i1',
      expect.objectContaining({ type: 'service_request_cancelled' })
    );
  });

  it.each([
    ['tiene pagos', staff({ installment: { ...staff().installment, payments: [{ id: 'pay1' }] } })],
    [
      'tiene un link vivo',
      staff({
        installment: {
          ...staff().installment,
          paymentLinks: [{ expiresAt: new Date(NOW.getTime() + 3_600_000) }],
        },
      }),
    ],
    ['está pagado con su cuota', staff({ status: 'PAID' })],
    ['ya se entregó', staff({ status: 'DELIVERED' })],
  ])('no se cancela si %s', async (_n, row) => {
    tenant.serviceRequest.findFirst.mockResolvedValue(row);
    await expect(cancelServiceRequest({ ...args, reason: 'x x x' })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    expect(tenant.$transaction).not.toHaveBeenCalled();
  });

  it('el job cancela los vencidos y salta los que tienen pagos o un link vivo', async () => {
    tenant.serviceRequest.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    tenant.serviceRequest.findFirst
      .mockResolvedValueOnce(staff({ id: 'a' }))
      .mockResolvedValueOnce(
        staff({ id: 'b', installment: { ...staff().installment, payments: [{ id: 'p' }] } })
      );
    await expect(expireServiceRequests({ institutionId: 'i1', now: NOW })).resolves.toBe(1);
    expect(tenant.serviceRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'AWAITING_PAYMENT', expiresAt: { lte: NOW } },
      })
    );
    expect(tx.serviceRequest.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.serviceRequest.updateMany).toHaveBeenCalledWith({
      where: { id: 'a', status: 'AWAITING_PAYMENT' },
      data: { status: 'CANCELLED', cancelledAt: NOW, cancelReason: 'no se pagó en 15 días' },
    });
  });
});
