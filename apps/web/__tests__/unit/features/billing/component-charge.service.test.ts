/** @jest-environment node */
/**
 * Pagar el siguiente componente al pedirlo (1/12): a quién se le ofrece, qué cuota se cobra y
 * cuándo se anula. SSOT: reference/04-business-logic/acceso-y-cartera.md §3.
 */

const tx = {
  paymentPlan: { create: jest.fn(), update: jest.fn() },
  installment: { findFirst: jest.fn(), create: jest.fn(), updateMany: jest.fn() },
  auditLog: { create: jest.fn() },
};
const tenant = {
  enrollment: { findFirst: jest.fn(), findMany: jest.fn() },
  module: { findFirst: jest.fn(), findMany: jest.fn() },
  installment: { findFirst: jest.fn() },
  accessRequest: { findFirst: jest.fn() },
  auditLog: { findFirst: jest.fn(), create: jest.fn() },
  $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
};
const mockBold = jest.fn(() => true);
const mockPrice = jest.fn();
const mockLinkFor = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({ createTenantClient: () => tenant }));
jest.mock('@/lib/billing/bold', () => ({ isBoldConfigured: () => mockBold() }));
jest.mock('@/features/billing/server/prices.service', () => ({
  currentPriceFor: (...a: unknown[]) => mockPrice(...a),
}));
jest.mock('@/features/billing/server/account.service', () => ({
  linkFor: (...a: unknown[]) => mockLinkFor(...a),
  // Lo mismo que `pendingOf`: el monto menos lo confirmado y no anulado.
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

import {
  componentCheckout,
  componentOffer,
  quickChargeOffer,
  quickChargeOfPerson,
  quickCheckout,
  voidRequestCharge,
} from '@/features/billing/server/component-charge.service';

const NOW = new Date('2026-12-01T15:00:00.000Z');
const decimal = (n: number) => ({ toNumber: () => n });
const target = { institutionId: 'i1', enrollmentId: 'e1', moduleId: 'm2', now: NOW };
const enrollment = (over: Record<string, unknown> = {}) => ({
  studentId: 's1',
  isMinorAtEnrollment: false,
  cohort: { programId: 'p1' },
  modules: [],
  paymentPlan: null,
  ...over,
});
const plan = (over: Record<string, unknown> = {}) => ({
  id: 'plan1',
  payerType: 'PERSON',
  partnerId: null,
  price: { period: 'PER_MODULE' },
  installments: [],
  ...over,
});
const PER_MODULE = { id: 'price1', period: 'PER_MODULE', amount: 95_000 };

beforeEach(() => {
  jest.clearAllMocks();
  mockBold.mockReturnValue(true);
  tenant.module.findFirst.mockResolvedValue({ grade: 6 });
  mockPrice.mockResolvedValue(PER_MODULE);
  mockLinkFor.mockResolvedValue({ url: 'https://bold/l', reference: 'ce-x' });
});

describe('componentOffer', () => {
  it('sin plan, con precio por componente: el precio', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(enrollment());
    await expect(componentOffer(target)).resolves.toEqual({ amount: 95_000 });
    expect(mockPrice).toHaveBeenCalledWith(expect.objectContaining({ programId: 'p1', grade: 6 }));
  });

  it.each([
    ['Bold sin configurar', () => mockBold.mockReturnValue(false), enrollment()],
    ['un menor', () => undefined, enrollment({ isMinorAtEnrollment: true })],
    ['ya habilitado', () => undefined, enrollment({ modules: [{ id: 'em1' }] })],
    ['plan de aliado', () => undefined, enrollment({ paymentPlan: plan({ partnerId: 'a1' }) })],
    [
      'un plan que cubre el programa',
      () => undefined,
      enrollment({ paymentPlan: plan({ price: { period: 'MONTHLY' } }) }),
    ],
    [
      'sin precio por componente',
      () => mockPrice.mockResolvedValue({ ...PER_MODULE, period: 'ONE_TIME' }),
      enrollment(),
    ],
  ])('no se ofrece con %s', async (_name, setup, row) => {
    setup();
    tenant.enrollment.findFirst.mockResolvedValue(row);
    await expect(componentOffer(target)).resolves.toBeNull();
  });

  it('con una cuota que ya abre el componente: lo pendiente de esa, aunque el plan no sea por componente', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(
      enrollment({
        paymentPlan: plan({
          price: null,
          installments: [
            {
              id: 'c3',
              position: 3,
              status: 'PARTIALLY_PAID',
              amount: decimal(95_000),
              payments: [{ amount: decimal(20_000), confirmedAt: NOW, voidedAt: null }],
            },
          ],
        }),
      })
    );
    await expect(componentOffer(target)).resolves.toEqual({ amount: 75_000 });
    expect(mockPrice).not.toHaveBeenCalled();
  });
});

describe('componentCheckout', () => {
  const args = {
    ...target,
    actorId: 's1',
    delivery: 'redirect' as const,
    payerEmail: null,
    origin: 'https://alba',
  };

  it('sin plan: crea el plan y la cuota que abre el componente, audita y pide el link', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(enrollment());
    tx.paymentPlan.create.mockResolvedValue({ id: 'planN' });
    tx.installment.create.mockResolvedValue({ id: 'cN' });

    const out = await componentCheckout(args);

    expect(tx.paymentPlan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          enrollmentId: 'e1',
          payerType: 'PERSON',
          payerPersonId: 's1',
          totalAmount: 95_000,
          priceId: 'price1',
        }),
      })
    );
    expect(tx.installment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        paymentPlanId: 'planN',
        position: 1,
        amount: 95_000,
        unlockModuleIds: ['m2'],
        dueOn: new Date('2026-12-01T00:00:00.000Z'),
      }),
      select: { id: true },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ entityId: 'cN', action: 'component_charge' }),
      })
    );
    expect(mockLinkFor).toHaveBeenCalledWith(
      expect.objectContaining({ installment: { id: 'cN', position: 1 }, pending: 95_000 })
    );
    expect(out).toEqual({ url: 'https://bold/l', reference: 'ce-x', amount: 95_000, position: 1 });
  });

  it('con plan por componente: sube el total y agrega la cuota al final', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(enrollment({ paymentPlan: plan() }));
    tx.installment.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ position: 4 });
    tx.installment.create.mockResolvedValue({ id: 'c5' });

    const out = await componentCheckout(args);

    expect(tx.paymentPlan.update).toHaveBeenCalledWith({
      where: { id: 'plan1' },
      data: { totalAmount: { increment: 95_000 } },
    });
    expect(tx.installment.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ position: 5 }) })
    );
    expect(out.position).toBe(5);
  });

  it('si otra petición ya creó la cuota, usa esa y no crea otra', async () => {
    const existing = {
      id: 'c5',
      position: 5,
      status: 'OPEN',
      amount: decimal(95_000),
      payments: [],
    };
    tenant.enrollment.findFirst
      .mockResolvedValueOnce(enrollment({ paymentPlan: plan() }))
      .mockResolvedValueOnce(enrollment({ paymentPlan: plan({ installments: [existing] }) }));
    tx.installment.findFirst.mockResolvedValueOnce({ id: 'c5' });

    const out = await componentCheckout(args);

    expect(tx.installment.create).not.toHaveBeenCalled();
    expect(mockLinkFor).toHaveBeenCalledWith(
      expect.objectContaining({ installment: { id: 'c5', position: 5 } })
    );
    expect(out.position).toBe(5);
  });

  it('CONFLICT si no se puede cobrar', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(enrollment({ isMinorAtEnrollment: true }));
    await expect(componentCheckout(args)).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(mockLinkFor).not.toHaveBeenCalled();
  });
});

describe('voidRequestCharge', () => {
  const args = { institutionId: 'i1', actorId: 'ops', requestId: 'r1', now: NOW };
  const AMOUNT = decimal(95_000);
  const open = (over: Record<string, unknown> = {}) => ({
    id: 'cN',
    amount: AMOUNT,
    paymentPlanId: 'plan1',
    payments: [],
    paymentLinks: [],
    ...over,
  });

  beforeEach(() => {
    tenant.accessRequest.findFirst.mockResolvedValue({ moduleId: 'm2', enrollmentId: 'e1' });
  });

  it('anula la cuota del componente sin pagos ni link vigente y baja el total', async () => {
    tenant.installment.findFirst.mockResolvedValue(open());
    tenant.auditLog.findFirst.mockResolvedValue({ id: 1 });
    tx.installment.updateMany.mockResolvedValue({ count: 1 });

    await expect(voidRequestCharge(args)).resolves.toBe(true);
    expect(tx.installment.updateMany).toHaveBeenCalledWith({
      where: { id: 'cN', status: 'OPEN' },
      data: { status: 'VOID' },
    });
    expect(tx.paymentPlan.update).toHaveBeenCalledWith({
      where: { id: 'plan1' },
      data: { totalAmount: { decrement: AMOUNT } },
    });
  });

  it.each([
    ['tiene un link vigente', open({ paymentLinks: [{ id: 'l1' }] }), { id: 1 }],
    ['tiene un pago', open({ payments: [{ id: 'p1' }] }), { id: 1 }],
    ['la creó el equipo en el plan', open(), null],
    ['es un cobro rápido del equipo', open(), { id: 1, after: { quick: true } }],
  ])('no la anula si %s', async (_name, installment, audit) => {
    tenant.installment.findFirst.mockResolvedValue(installment);
    tenant.auditLog.findFirst.mockResolvedValue(audit);
    await expect(voidRequestCharge(args)).resolves.toBe(false);
    expect(tx.installment.updateMany).not.toHaveBeenCalled();
  });
});

describe('cobro rápido', () => {
  const quick = { institutionId: 'i1', enrollmentId: 'e1', now: NOW };
  const route = [
    { id: 'm1', name: 'Uno', grade: 6 },
    { id: 'm2', name: 'Dos', grade: 6 },
    { id: 'm3', name: 'Tres', grade: 8 },
    { id: 'm4', name: 'Cuatro', grade: 8 },
  ];
  const checkout = {
    ...quick,
    actorId: 'staff1',
    delivery: 'chat' as const,
    payerEmail: null,
    origin: 'https://alba',
  };

  beforeEach(() => {
    tenant.module.findMany.mockResolvedValue(route);
  });

  it('ofrece, en orden, lo que no está abierto ni tiene cuota, con el precio de su grado', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(
      enrollment({
        startsAtModule: 1,
        modules: [{ moduleId: 'm1' }],
        paymentPlan: plan({ installments: [{ unlockModuleIds: ['m2'] }] }),
      })
    );
    mockPrice.mockImplementation(async ({ grade }: { grade: number }) => ({
      ...PER_MODULE,
      amount: grade === 8 ? 120_000 : 95_000,
    }));
    await expect(quickChargeOffer(quick)).resolves.toEqual([
      { moduleId: 'm3', name: 'Tres', amount: 120_000 },
      { moduleId: 'm4', name: 'Cuatro', amount: 120_000 },
    ]);
    expect(tenant.module.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ position: { gte: 1 } }) })
    );
    // Un precio por grado, no uno por componente.
    expect(mockPrice).toHaveBeenCalledTimes(1);
  });

  it('se corta en el primer componente sin precio por componente', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(enrollment());
    mockPrice.mockImplementation(async ({ grade }: { grade: number }) =>
      grade === 6 ? PER_MODULE : null
    );
    await expect(quickChargeOffer(quick)).resolves.toEqual([
      { moduleId: 'm1', name: 'Uno', amount: 95_000 },
      { moduleId: 'm2', name: 'Dos', amount: 95_000 },
    ]);
  });

  it.each([
    ['Bold sin configurar', () => mockBold.mockReturnValue(false), enrollment()],
    ['un menor', () => undefined, enrollment({ isMinorAtEnrollment: true })],
    ['plan de aliado', () => undefined, enrollment({ paymentPlan: plan({ partnerId: 'a1' }) })],
    [
      'un plan que cubre el programa',
      () => undefined,
      enrollment({ paymentPlan: plan({ price: { period: 'MONTHLY' } }) }),
    ],
    ['sin precio', () => mockPrice.mockResolvedValue(null), enrollment()],
    ['sin matrícula activa', () => undefined, null],
  ])('no se ofrece con %s', async (_name, setup, row) => {
    setup();
    tenant.enrollment.findFirst.mockResolvedValue(row);
    await expect(quickChargeOffer(quick)).resolves.toBeNull();
  });

  it('de una persona: su matrícula activa más reciente que tenga algo que cobrar', async () => {
    tenant.enrollment.findMany.mockResolvedValue([{ id: 'intro' }, { id: 'e1' }]);
    tenant.enrollment.findFirst.mockImplementation(async ({ where }: { where: { id: string } }) =>
      where.id === 'e1' ? enrollment() : null
    );
    const out = await quickChargeOfPerson({ institutionId: 'i1', personId: 's1', now: NOW });
    expect(out).toMatchObject({ enrollmentId: 'e1' });
    expect(out?.stages).toHaveLength(4);
  });

  it('sin plan: un plan y una sola cuota por la suma, que abre los elegidos', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(enrollment());
    tx.paymentPlan.create.mockResolvedValue({ id: 'planN' });
    tx.installment.create.mockResolvedValue({ id: 'cN' });

    const out = await quickCheckout({ ...checkout, count: 3 });

    expect(tx.paymentPlan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ totalAmount: 285_000, priceId: 'price1' }),
      })
    );
    expect(tx.installment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        paymentPlanId: 'planN',
        position: 1,
        amount: 285_000,
        unlockModuleIds: ['m1', 'm2', 'm3'],
        dueOn: new Date('2026-12-01T00:00:00.000Z'),
      }),
      select: { id: true },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: 'staff1',
          action: 'component_charge',
          after: expect.objectContaining({ moduleIds: ['m1', 'm2', 'm3'], quick: true }),
        }),
      })
    );
    expect(mockLinkFor).toHaveBeenCalledWith(
      expect.objectContaining({ installment: { id: 'cN', position: 1 }, pending: 285_000 })
    );
    expect(out).toMatchObject({ amount: 285_000, position: 1, names: ['Uno', 'Dos', 'Tres'] });
  });

  it('con plan por componente: sube el total y agrega la cuota al final', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(enrollment({ paymentPlan: plan() }));
    tx.installment.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ position: 2 });
    tx.installment.create.mockResolvedValue({ id: 'c3' });

    const out = await quickCheckout({ ...checkout, count: 1 });

    expect(tx.paymentPlan.update).toHaveBeenCalledWith({
      where: { id: 'plan1' },
      data: { totalAmount: { increment: 95_000 } },
    });
    expect(tx.paymentPlan.create).not.toHaveBeenCalled();
    expect(out).toMatchObject({ position: 3, installmentId: 'c3', names: ['Uno'] });
  });

  it('CONFLICT si otra petición ya cobró alguno de esos componentes, y no pide link', async () => {
    tenant.enrollment.findFirst.mockResolvedValue(enrollment({ paymentPlan: plan() }));
    tx.installment.findFirst.mockResolvedValueOnce({ id: 'otra' });
    await expect(quickCheckout({ ...checkout, count: 2 })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    expect(tx.installment.create).not.toHaveBeenCalled();
    expect(mockLinkFor).not.toHaveBeenCalled();
  });

  it.each([0, 5])('CONFLICT si se piden %s componentes de 4', async (count) => {
    tenant.enrollment.findFirst.mockResolvedValue(enrollment());
    await expect(quickCheckout({ ...checkout, count })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    expect(tenant.$transaction).not.toHaveBeenCalled();
  });

  it('por correo hace falta el correo', async () => {
    await expect(quickCheckout({ ...checkout, delivery: 'email', count: 1 })).rejects.toMatchObject(
      { code: 'CONFLICT' }
    );
  });
});
