/** @jest-environment jsdom */
/** «Seguir por WhatsApp» en «Terminaste» (17/12). SSOT: app/(student)/aprender/continue-form.tsx. */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ContinueForm } from '@/app/(student)/aprender/continue-form';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${JSON.stringify(values)}` : key,
}));

const fetchMock = jest.fn();
const tab = { location: { href: '' }, close: jest.fn() };
beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({
    ok: true,
    json: async () => ({ data: { whatsapp: 'https://wa.me/573001234567?text=Hola' } }),
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  window.open = jest.fn(() => tab) as unknown as typeof window.open;
  tab.location.href = '';
});

it('con el grado dice su ruta, lo manda y abre WhatsApp en la pestaña del clic', async () => {
  const user = userEvent.setup();
  render(<ContinueForm initialGrade={null} />);
  const send = screen.getByRole('button', { name: /submit/ });
  expect(send).toBeDisabled();

  await user.selectOptions(screen.getByRole('combobox', { name: 'label' }), '7');
  expect(screen.getByText('route {"start":8,"count":8}')).toBeTruthy();
  await user.click(send);

  expect(window.open).toHaveBeenCalledWith('', '_blank');
  expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({ lastApprovedGrade: 7 });
  expect(tab.location.href).toBe('https://wa.me/573001234567?text=Hola');
  expect(await screen.findByText('sent')).toBeTruthy();
});

it('si falla, cierra la pestaña y lo dice', async () => {
  fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) });
  const user = userEvent.setup();
  render(<ContinueForm initialGrade={9} />);
  await user.click(screen.getByRole('button', { name: /submit/ }));
  expect(tab.close).toHaveBeenCalled();
  expect(await screen.findByText('error')).toBeTruthy();
});
