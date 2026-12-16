/** @jest-environment jsdom */
/**
 * Trámites y enlace por correo en la ficha de un chat (14/12).
 * SSOT: app/(staff)/mensajes/conversation-actions.tsx.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  LinkByEmailAction,
  ServiceRequestsAction,
} from '@/app/(staff)/mensajes/conversation-actions';

jest.setTimeout(15_000);

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
  useFormatter: () => ({ number: (n: number) => `$${n}` }),
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock('@/lib/a11y/announce', () => ({ useAnnounce: () => ({ announce: jest.fn() }) }));

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ data: {} }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

const body = (i = 0) => JSON.parse(fetchMock.mock.calls[i][1].body as string);

it('enlazar por correo: solo con un correo válido, y lo envía sin espacios', async () => {
  render(<LinkByEmailAction conversationId="conv-1" />);
  const button = screen.getByRole('button', { name: 'link' });
  expect(button).toBeDisabled();
  await userEvent.type(screen.getByLabelText(/linkEmail/), ' laura@correo.co ');
  await userEvent.click(button);
  expect(fetchMock.mock.calls[0][0]).toBe('/api/conversations/conv-1/link');
  expect(body()).toEqual({ email: 'laura@correo.co' });
});

it('un trámite que espera el pago se cobra desde aquí; pedir otro del mismo tipo no se ofrece', async () => {
  render(
    <ServiceRequestsAction
      conversationId="conv-1"
      open={[
        {
          id: 'cuid0000000000000000sr01',
          code: 'SOL-0004',
          kind: 'GRADUATION',
          status: 'AWAITING_PAYMENT',
          pending: 350_000,
          payable: true,
        },
      ]}
      can={{ STUDY_CERTIFICATE: true, GRADUATION: true }}
      hasEmail
      canChat
    />
  );
  expect(screen.getByText(/service.pending \$350000/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'service.askGraduation' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: /linkToChat/ }));
  expect(fetchMock.mock.calls[0][0]).toBe('/api/conversations/conv-1/service-link');
  expect(body()).toEqual({ requestId: 'cuid0000000000000000sr01', delivery: 'chat' });
});

it('pedir el certificado pide lugar y motivo', async () => {
  render(
    <ServiceRequestsAction
      conversationId="conv-1"
      open={[]}
      can={{ STUDY_CERTIFICATE: true, GRADUATION: false }}
      hasEmail={false}
      canChat={false}
    />
  );
  expect(screen.queryByRole('button', { name: 'service.askGraduation' })).toBeNull();
  expect(screen.getByText('linkNoWindow')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'service.askCertificate' }));
  const create = screen.getByRole('button', { name: 'service.create' });
  expect(create).toBeDisabled();
  await userEvent.type(screen.getByLabelText(/service.documentPlace/), 'Cali');
  await userEvent.type(screen.getByLabelText(/service.reason/), 'Trabajo');
  await userEvent.click(create);
  expect(fetchMock.mock.calls[0][0]).toBe('/api/conversations/conv-1/service-request');
  expect(body()).toEqual({ kind: 'STUDY_CERTIFICATE', documentPlace: 'Cali', reason: 'Trabajo' });
});
