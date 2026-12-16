/** @jest-environment jsdom */
/**
 * «Cobro rápido» en la ficha de un chat (14/12): cuántos componentes, cuánto suma y por dónde va.
 * SSOT: reference/04-business-logic/acceso-y-cartera.md §3, «Cobro rápido desde un chat».
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuickChargeAction } from '@/app/(staff)/mensajes/conversation-actions';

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

const STAGES = [
  { name: 'Uno', amount: 95_000 },
  { name: 'Dos', amount: 95_000 },
  { name: 'Tres', amount: 120_000 },
];

it('suma los componentes elegidos y pide un solo link con cuántos son', async () => {
  render(<QuickChargeAction conversationId="conv-1" stages={STAGES} hasEmail canChat />);
  expect(screen.getByText('quickTotal $95000 «Uno»')).toBeInTheDocument();

  await userEvent.selectOptions(screen.getByLabelText('quickCount'), '3');
  expect(screen.getByText('quickTotal $310000 «Uno», «Dos», «Tres»')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'linkToChat' }));
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/conversations/conv-1/payment-link',
    expect.objectContaining({ body: JSON.stringify({ delivery: 'chat', components: 3 }) })
  );
});

it('con un solo componente no hay qué elegir; sin correo o fuera de las 24 h, lo dice', () => {
  render(
    <QuickChargeAction
      conversationId="conv-1"
      stages={STAGES.slice(0, 1)}
      hasEmail={false}
      canChat={false}
    />
  );
  expect(screen.queryByLabelText('quickCount')).toBeNull();
  expect(screen.getByRole('button', { name: 'linkToChat' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'linkByEmail' })).toBeDisabled();
  expect(screen.getByText('linkNoWindow')).toBeInTheDocument();
  expect(screen.getByText('linkNoEmail')).toBeInTheDocument();
});
