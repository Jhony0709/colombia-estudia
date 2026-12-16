/** @jest-environment node */
/**
 * El trámite sigue a su cuota (14/12): pagada, PAID y avisos; si un pago se anula, vuelve a esperar.
 * SSOT: features/requests/server/service-request-sync.service.ts.
 */

const tenant = {
  serviceRequest: { findFirst: jest.fn(), updateMany: jest.fn() },
};
const mockNotify = jest.fn();
const mockNotifyMany = jest.fn();

jest.mock('@/lib/db/tenant', () => ({ createTenantClient: () => tenant }));
jest.mock('@/features/notifications/server/notifications.service', () => ({
  notify: (...a: unknown[]) => mockNotify(...a),
  notifyMany: (...a: unknown[]) => mockNotifyMany(...a),
  staffPersonIds: async () => ['ops1'],
}));

import { syncServiceRequest } from '@/features/requests/server/service-request-sync.service';

const NOW = new Date('2026-12-14T15:00:00.000Z');
const args = { institutionId: 'i1', installmentId: 'iN', now: NOW };
const row = (status: string, installment: string) => ({
  id: 'sr1',
  code: 'SOL-0003',
  kind: 'STUDY_CERTIFICATE',
  status,
  personId: 'p1',
  person: { givenName: 'Laura', familyName: 'Gómez' },
  installment: { status: installment },
});

beforeEach(() => {
  jest.clearAllMocks();
  tenant.serviceRequest.updateMany.mockResolvedValue({ count: 1 });
});

it('cuota pagada: el trámite queda pagado y avisa a la persona y al equipo', async () => {
  tenant.serviceRequest.findFirst.mockResolvedValue(row('AWAITING_PAYMENT', 'PAID'));
  await expect(syncServiceRequest(args)).resolves.toBe('PAID');
  expect(tenant.serviceRequest.updateMany).toHaveBeenCalledWith({
    where: { id: 'sr1', status: 'AWAITING_PAYMENT' },
    data: { status: 'PAID', paidAt: NOW },
  });
  expect(mockNotify).toHaveBeenCalledWith(
    'i1',
    expect.objectContaining({ personId: 'p1', type: 'service_request_paid' })
  );
  expect(mockNotifyMany).toHaveBeenCalledWith(
    'i1',
    ['ops1'],
    expect.objectContaining({ title: 'Trámite pagado: SOL-0003' })
  );
});

it('pago anulado: un trámite pagado vuelve a esperar el pago, sin avisos', async () => {
  tenant.serviceRequest.findFirst.mockResolvedValue(row('PAID', 'PARTIALLY_PAID'));
  await expect(syncServiceRequest(args)).resolves.toBe('AWAITING_PAYMENT');
  expect(tenant.serviceRequest.updateMany).toHaveBeenCalledWith({
    where: { id: 'sr1', status: 'PAID' },
    data: { status: 'AWAITING_PAYMENT', paidAt: null },
  });
  expect(mockNotify).not.toHaveBeenCalled();
});

it('una cuota sin trámite, o un trámite ya en su estado, no cambia nada', async () => {
  tenant.serviceRequest.findFirst.mockResolvedValue(null);
  await expect(syncServiceRequest(args)).resolves.toBeNull();
  tenant.serviceRequest.findFirst.mockResolvedValue(row('PAID', 'PAID'));
  await expect(syncServiceRequest(args)).resolves.toBeNull();
  expect(tenant.serviceRequest.updateMany).not.toHaveBeenCalled();
});
