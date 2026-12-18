/** @jest-environment node */
/** El aviso de cuota por vencer del job diario (18/12, Kris): a 3 días, una vez por cuota. */

const mockFindInstallments = jest.fn();
const mockNotify = jest.fn();
const mockPolicy = jest.fn();

const anyModel = () =>
  new Proxy({}, { get: () => jest.fn(async () => []) }) as Record<string, jest.Mock>;
const mockDb = new Proxy(
  {},
  {
    get: (_t, model: string) =>
      model === 'installment'
        ? { findMany: mockFindInstallments }
        : model === 'conversation'
          ? { deleteMany: async () => ({ count: 0 }) }
          : anyModel(),
  }
);

jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({
  prisma: { institution: { findMany: async () => [{ id: 'inst-1', name: 'ALBA' }] } },
  createTenantClient: () => mockDb,
}));
jest.mock('@/lib/mail', () => ({ getMailer: jest.fn(), isMailConfigured: () => false }));
jest.mock('@/lib/mail/templates/overdue', () => ({ renderOverdueEmail: jest.fn() }));
jest.mock('@/lib/observability/logger', () => ({
  logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn() },
}));
jest.mock('@/features/learn/server/attempt.service', () => ({ expireIfDue: jest.fn() }));
jest.mock('@/features/certificates/server/certificates.service', () => ({
  issueDueCertificates: async () => ({ issued: 0, completedEnrollments: 0 }),
}));
jest.mock('@/features/billing/server/billing.service', () => ({
  settleAgreements: async () => 0,
  confirmPayment: jest.fn(),
}));
jest.mock('@/features/billing/server/account.service', () => ({
  syncOpenPaymentLinks: async () => 0,
}));
jest.mock('@/features/notifications/server/notifications.service', () => ({
  notify: (...a: unknown[]) => mockNotify(...a),
  notifyMany: jest.fn(async () => ({ created: 0 })),
  staffPersonIds: async () => [],
}));
jest.mock('@/features/admin/server/policies.service', () => ({
  getPolicy: (...a: unknown[]) => mockPolicy(...a),
}));
jest.mock('@/features/content/server/media.service', () => ({
  sweepUnusedMedia: async () => ({ swept: 0, failed: 0 }),
}));
jest.mock('@/features/requests/server/service-requests.service', () => ({
  expireServiceRequests: async () => 0,
}));
jest.mock('@/features/messaging/server/chat-media.service', () => ({
  removeChatMedia: async () => undefined,
}));

import { runDailyJob } from '@/features/jobs/server/daily.service';

// El job corre a las 7:00 de Bogotá; las cuotas vencen a las 00:00 UTC de su día.
const NOW = new Date('2027-01-12T12:00:00.000Z');
const TODAY = new Date('2027-01-12T00:00:00.000Z');

const row = (id: string, dueOn: string, payerType = 'PERSON') => ({
  id,
  position: 2,
  amount: { toNumber: () => 150000 },
  dueOn: new Date(`${dueOn}T00:00:00.000Z`),
  paymentPlan: {
    payerType,
    payerPerson: payerType === 'PERSON' ? { id: 'payer-1', givenName: 'Ana', email: null } : null,
    enrollment: { cohort: { code: 'B-27', program: { name: 'Bachillerato' } } },
  },
});

const dueSoonCall = () =>
  mockFindInstallments.mock.calls.find(([args]) => args.where.dueOn.gt !== undefined);
const overdueCall = () =>
  mockFindInstallments.mock.calls.find(([args]) => args.where.dueOn.lt !== undefined);

beforeEach(() => {
  jest.clearAllMocks();
  mockNotify.mockResolvedValue({ created: true });
  mockFindInstallments.mockImplementation(async ({ where }) =>
    where.dueOn.gt ? [row('inst-a', '2027-01-15'), row('inst-b', '2027-01-14', 'PARTNER')] : []
  );
});

describe('runDailyJob: cuotas por vencer', () => {
  it('busca de mañana a 3 días y avisa una vez por cuota a quien paga', async () => {
    mockPolicy.mockResolvedValue({ notifyPayerOnOverdue: true });

    const [report] = await runDailyJob({ now: NOW });

    const [args] = dueSoonCall() ?? [];
    expect(args.where).toEqual({
      status: { in: ['OPEN', 'PARTIALLY_PAID'] },
      dueOn: { gt: TODAY, lte: new Date('2027-01-15T00:00:00.000Z') },
    });
    expect(mockNotify).toHaveBeenCalledTimes(1);
    expect(mockNotify).toHaveBeenCalledWith('inst-1', {
      personId: 'payer-1',
      type: 'installment_due_soon',
      title: 'Tu cuota vence pronto',
      body: expect.stringContaining('vence el 2027-01-15'),
      href: '/aprender/mi-cuenta',
      dedupeKey: 'installment_due_soon:inst-a',
    });
    expect(report?.dueSoonReminders).toBe(1);
  });

  it('la mora empieza al día siguiente del vencimiento, en Bogotá', async () => {
    mockPolicy.mockResolvedValue({ notifyPayerOnOverdue: true });

    // 23:30 del 11 en Bogotá: hoy sigue siendo el 11.
    await runDailyJob({ now: new Date('2027-01-12T04:30:00.000Z') });

    const [args] = overdueCall() ?? [];
    expect(args.where.dueOn).toEqual({ lt: new Date('2027-01-11T00:00:00.000Z') });
  });

  it('un aviso repetido no cuenta', async () => {
    mockPolicy.mockResolvedValue({ notifyPayerOnOverdue: true });
    mockNotify.mockResolvedValue({ created: false });

    const [report] = await runDailyJob({ now: NOW });

    expect(report?.dueSoonReminders).toBe(0);
  });

  it('con la política apagada no busca ni avisa', async () => {
    mockPolicy.mockResolvedValue({ notifyPayerOnOverdue: false });

    const [report] = await runDailyJob({ now: NOW });

    expect(dueSoonCall()).toBeUndefined();
    expect(mockNotify).not.toHaveBeenCalled();
    expect(report?.dueSoonReminders).toBe(0);
  });
});
