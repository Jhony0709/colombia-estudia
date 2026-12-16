/** @jest-environment jsdom */
/** Pagar primero el siguiente componente (14/12); el menor, sin monto, solo lo pide. */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UnlockRequestButton } from '@/app/(student)/aprender/unlock-request-button';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
  useFormatter: () => ({ number: (n: number) => `$${n}` }),
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock('@/lib/a11y/announce', () => ({ useAnnounce: () => ({ announce: jest.fn() }) }));

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock
    .mockReset()
    .mockResolvedValue({ ok: true, json: async () => ({ data: { requestedAt: '2026-12-14' } }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

const BASE = { enrollmentId: 'e-1', moduleId: 'm-2', moduleName: 'Dos', requestedAt: null };
const URL = '/api/learn/enrollments/e-1/modules/m-2/request';

it('con monto, pagar va primero y pide con pago', async () => {
  render(<UnlockRequestButton {...BASE} payAmount={95_000} />);
  const buttons = screen.getAllByRole('button');
  expect(buttons[0]).toHaveTextContent('payCta $95000');
  await userEvent.click(buttons[0]!);
  expect(fetchMock).toHaveBeenCalledWith(
    URL,
    expect.objectContaining({ body: JSON.stringify({ pay: true }) })
  );
});

it('pedírselo al tutor queda debajo y no paga', async () => {
  render(<UnlockRequestButton {...BASE} payAmount={95_000} />);
  await userEvent.click(screen.getByRole('button', { name: /askTutor/ }));
  expect(fetchMock).toHaveBeenCalledWith(URL, { method: 'POST' });
});

it('sin monto (menor o sin Bold) solo se pide', () => {
  render(<UnlockRequestButton {...BASE} />);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.getByRole('button', { name: /^cta/ })).toBeInTheDocument();
});
