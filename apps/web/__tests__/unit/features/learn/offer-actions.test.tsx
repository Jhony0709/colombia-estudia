/** @jest-environment jsdom */
/** «Tu bachillerato» (17/12). SSOT: app/(student)/aprender/offer-actions.tsx. */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GradePicker, NextActions } from '@/app/(student)/aprender/offer-actions';

const refresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${JSON.stringify(values)}` : key,
}));

const fetchMock = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock as unknown as typeof fetch;
});

it('el grado se guarda y la página se actualiza', async () => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: { saved: true } }) });
  const user = userEvent.setup();
  render(<GradePicker initialGrade={null} />);
  await user.selectOptions(screen.getByRole('combobox', { name: 'label' }), '8');
  await user.click(screen.getByRole('button', { name: 'save' }));
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/learn/continue',
    expect.objectContaining({ method: 'PUT', body: JSON.stringify({ lastApprovedGrade: 8 }) })
  );
  expect(refresh).toHaveBeenCalled();
});

it('sin precio (menor o sin pago en línea) solo hay «Hablar con un tutor»', () => {
  render(<NextActions grade={9} price={null} name="Dominio" />);
  expect(screen.queryByRole('button', { name: /pay/ })).toBeNull();
  expect(screen.getByRole('button', { name: /tutor/ })).toBeTruthy();
});

it('si el pago falla dice el motivo del servidor', async () => {
  fetchMock.mockResolvedValue({
    ok: false,
    json: async () => ({ error: { code: 'CONFLICT', message: 'Habla con un tutor' } }),
  });
  const user = userEvent.setup();
  render(<NextActions grade={9} price="$95.000" name="Dominio" />);
  await user.click(screen.getByRole('button', { name: /payLabel/ }));
  expect(fetchMock).toHaveBeenCalledWith('/api/learn/continue/pay', { method: 'POST' });
  expect(await screen.findByText(/Habla con un tutor/)).toBeTruthy();
});
