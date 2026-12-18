/** @jest-environment jsdom */
/** Registro corto (17/12): sin documento; manda celular, último grado y la contraseña que elige. */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RegistrationContent from '@/app/(public)/registro/registration-content';

jest.setTimeout(20_000);

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useFormatter: () => ({ dateTime: () => '1 de mayo de 1990' }),
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const fetchMock = jest.fn();
beforeEach(() => {
  Element.prototype.scrollIntoView = jest.fn();
  fetchMock.mockReset().mockResolvedValue({
    ok: true,
    json: async () => ({
      data: { next: '/aprender', isMinor: false, enrollment: { status: 'NO_INTRO_COHORT' } },
    }),
  });
  global.fetch = fetchMock as unknown as typeof fetch;
});

it('pide lo necesario, la contraseña y manda el grado como número', async () => {
  const user = userEvent.setup();
  render(<RegistrationContent institutionName="ALBA" dataPolicyUrl={null} />);
  const next = () => user.click(screen.getByRole('button', { name: 'continue' }));

  await user.type(screen.getByRole('textbox', { name: /givenName/ }), 'Ana');
  await user.type(screen.getByRole('textbox', { name: /familyName/ }), 'Pérez');
  await next();
  await user.type(screen.getByRole('textbox', { name: /birthDate/ }), '01/05/1990');
  await next();
  await user.type(screen.getByRole('textbox', { name: /^email/ }), 'ana@example.com');
  await next();
  await user.type(screen.getByRole('textbox', { name: /^phone/ }), '3001234567');
  await next();
  await user.selectOptions(screen.getByRole('combobox', { name: /^grade/ }), '9');
  await next();
  await user.type(screen.getByLabelText(/^password/), 'una-contraseña-larga');
  await user.type(screen.getByLabelText(/^repeatPassword/), 'una-contraseña-larga');
  await next();
  await user.click(screen.getByRole('button', { name: 'convo.accept' }));
  await user.click(screen.getByRole('button', { name: 'submit' }));

  const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
  expect(body).toEqual({
    givenName: 'Ana',
    familyName: 'Pérez',
    email: 'ana@example.com',
    phone: '3001234567',
    birthDate: '1990-05-01',
    lastApprovedGrade: 9,
    password: 'una-contraseña-larga',
    acceptsDataPolicy: true,
  });
  expect(await screen.findByText('route')).toBeTruthy();
});
