/** @jest-environment jsdom */
/** `/mensajes/respuestas` (19/12): las plantillas con botones, su atajo y la vista previa. */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  SavedRepliesEditor,
  shortcutOf,
} from '@/app/(staff)/mensajes/respuestas/saved-replies-editor';

jest.setTimeout(15_000);

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));
const refresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
jest.mock('@/components/organisms/toaster', () => ({ useToast: () => ({ toast: jest.fn() }) }));

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ data: {} }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

it('el atajo sale del nombre, sin tildes ni signos', () => {
  expect(shortcutOf('¿Seguimos con la matrícula?')).toBe('seguimos-con-la-matricula');
  expect(shortcutOf('Horario')).toBe('horario');
});

it('crea una plantilla con botones: el atajo sigue al nombre y la vista previa los muestra', async () => {
  render(<SavedRepliesEditor replies={[]} />);
  await userEvent.type(screen.getByLabelText(/titleField/), '¿Seguimos?');
  expect(screen.getByLabelText(/^shortcut/)).toHaveValue('seguimos');
  await userEvent.type(screen.getByLabelText(/^body/), '¿Te matriculo?');
  await userEvent.click(screen.getByRole('button', { name: 'addButton' }));
  await userEvent.type(screen.getByLabelText('buttonLabel 1'), 'Sí');
  await userEvent.click(screen.getByRole('button', { name: 'addButton' }));
  await userEvent.type(screen.getByLabelText('buttonLabel 2'), 'sí');
  expect(screen.getByRole('alert')).toHaveTextContent('repeated');
  expect(screen.getByRole('button', { name: 'save' })).toBeDisabled();
  await userEvent.clear(screen.getByLabelText('buttonLabel 2'));
  await userEvent.type(screen.getByLabelText('buttonLabel 2'), 'Todavía no');
  const preview = screen.getByText('preview').closest('figure')!;
  expect(preview).toHaveTextContent('¿Te matriculo?');
  expect(preview).toHaveTextContent('Todavía no');
  await userEvent.click(screen.getByRole('button', { name: 'save' }));
  expect(fetchMock).toHaveBeenCalledWith('/api/saved-replies', expect.anything());
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
    shortcut: 'seguimos',
    title: '¿Seguimos?',
    body: '¿Te matriculo?',
    buttons: ['Sí', 'Todavía no'],
  });
});

it('editar no cambia el atajo al cambiar el nombre; la lista enseña los botones', async () => {
  render(
    <SavedRepliesEditor
      replies={[
        { id: 'r1', shortcut: 'seguir', title: 'Seguir', body: '¿Seguimos?', buttons: ['Sí'] },
      ]}
    />
  );
  expect(screen.getByRole('list', { name: 'buttons' })).toHaveTextContent('Sí');
  await userEvent.click(screen.getByRole('button', { name: 'editLabel Seguir' }));
  await userEvent.type(screen.getByLabelText(/titleField/), ' ya');
  expect(screen.getByLabelText(/^shortcut/)).toHaveValue('seguir');
});
