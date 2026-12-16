/** @jest-environment jsdom */
/**
 * Trámites en `/aprender/certificados` (14/12): pedir el certificado y seguir cada solicitud.
 * SSOT: app/(student)/aprender/certificados/service-requests.tsx.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  MyServiceRequests,
  StudyCertificateRequest,
  type MyServiceRequest,
} from '@/app/(student)/aprender/certificados/service-requests';

jest.setTimeout(15_000);

const refresh = jest.fn();
jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
  useFormatter: () => ({
    number: (n: number) => `$${n}`,
    dateTime: (d: Date) => d.toISOString().slice(0, 10),
  }),
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
jest.mock('@/lib/a11y/announce', () => ({ useAnnounce: () => ({ announce: jest.fn() }) }));
jest.mock('@fluxus-ui/ui/react', () => ({
  ...jest.requireActual('@fluxus-ui/ui/react'),
  Steps: ({
    items,
    current,
  }: {
    items: Array<{ key: string; state?: string }>;
    current?: string;
  }) => (
    <ol data-current={current ?? ''}>
      {items.map((i) => (
        <li key={i.key} data-state={i.state}>
          {i.key}
        </li>
      ))}
    </ol>
  ),
}));

const fetchMock = jest.fn();
beforeEach(() => {
  refresh.mockReset();
  fetchMock
    .mockReset()
    .mockResolvedValue({ ok: true, json: async () => ({ data: { code: 'SOL-0001' } }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

const row = (over: Partial<MyServiceRequest> = {}): MyServiceRequest => ({
  id: 'sr1',
  code: 'SOL-0001',
  kind: 'STUDY_CERTIFICATE',
  status: 'AWAITING_PAYMENT',
  amount: 11_000,
  payable: true,
  pending: 11_000,
  expiresAt: '2026-12-29T15:00:00.000Z',
  createdAt: '2026-12-14T15:00:00.000Z',
  paidAt: null,
  deliveredAt: null,
  cancelReason: null,
  ...over,
});

it('pide el certificado con lugar y motivo, y recarga para mostrarlo con su código', async () => {
  render(<StudyCertificateRequest />);
  await userEvent.click(screen.getByRole('button', { name: 'cta' }));
  const send = screen.getByRole('button', { name: 'send' });
  expect(send).toBeDisabled();
  await userEvent.type(screen.getByLabelText(/documentPlace/), 'Medellín');
  await userEvent.type(screen.getByLabelText(/reason/), 'Para el trabajo');
  await userEvent.click(send);
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/learn/service-requests',
    expect.objectContaining({
      body: JSON.stringify({
        kind: 'STUDY_CERTIFICATE',
        documentPlace: 'Medellín',
        reason: 'Para el trabajo',
      }),
    })
  );
  expect(refresh).toHaveBeenCalled();
});

it('esperando el pago: dice cuánto y hasta cuándo, y el botón paga por la ruta del trámite', async () => {
  render(<MyServiceRequests rows={[row()]} />);
  expect(screen.getByText('payBy $11000 2026-12-29')).toBeInTheDocument();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: { url: 'about:blank' } }) });
  await userEvent.click(screen.getByRole('button', { name: 'payByEmail' }));
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/learn/service-requests/sr1/pay',
    expect.objectContaining({ body: JSON.stringify({ delivery: 'email' }) })
  );
});

it('sin cuota lo gestiona el equipo; entregado, todos los pasos hechos; cancelado, el motivo', () => {
  const { container } = render(
    <MyServiceRequests
      rows={[
        row({ id: 'a', payable: false, pending: 0 }),
        row({
          id: 'b',
          code: 'SOL-0002',
          status: 'DELIVERED',
          paidAt: '2026-12-15T00:00:00Z',
          deliveredAt: '2026-12-16T00:00:00Z',
        }),
        row({
          id: 'c',
          code: 'SOL-0003',
          status: 'CANCELLED',
          cancelReason: 'no se pagó en 15 días',
        }),
      ]}
    />
  );
  expect(screen.getByText('managed $11000')).toBeInTheDocument();
  expect(screen.queryAllByRole('button', { name: 'payOnline' })).toHaveLength(0);
  const delivered = container.querySelectorAll('ol')[1]!;
  expect(delivered.getAttribute('data-current')).toBe('');
  expect([...delivered.querySelectorAll('li')].map((li) => li.getAttribute('data-state'))).toEqual([
    'done',
    'done',
    'done',
  ]);
  expect(screen.getByText('cancelled no se pagó en 15 días')).toBeInTheDocument();
});
