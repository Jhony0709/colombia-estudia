/** @jest-environment jsdom */
/**
 * Atajos de un chat (6/12): J/K, R, T y E; no actúan mientras se escribe y se pueden apagar
 * (WCAG 2.1.4). SSOT: app/(staff)/mensajes/chat-shortcuts.tsx.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChatShortcuts } from '@/app/(staff)/mensajes/chat-shortcuts';

const mockPush = jest.fn();
jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));

const take = jest.fn();
const close = jest.fn();
function setup(props: Partial<React.ComponentProps<typeof ChatShortcuts>> = {}) {
  return render(
    <>
      <button data-shortcut="take" onClick={take}>
        Tomar
      </button>
      <button data-shortcut="close" onClick={close}>
        Cerrar
      </button>
      <textarea id="chat-reply" aria-label="Respuesta" />
      <ChatShortcuts prev="/mensajes/a" next="/mensajes/c" {...props} />
    </>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
});

it('J y K cambian de chat; sin vecino, no hacen nada', async () => {
  const { unmount } = setup();
  await userEvent.keyboard('j');
  expect(mockPush).toHaveBeenLastCalledWith('/mensajes/c');
  await userEvent.keyboard('K');
  expect(mockPush).toHaveBeenLastCalledWith('/mensajes/a');
  unmount();
  mockPush.mockClear();
  setup({ prev: null, next: null });
  await userEvent.keyboard('jk');
  expect(mockPush).not.toHaveBeenCalled();
});

it('T y E pulsan el botón de la pantalla, y R lleva a la caja sin escribir la letra', async () => {
  setup();
  await userEvent.keyboard('t');
  expect(take).toHaveBeenCalledTimes(1);
  await userEvent.keyboard('e');
  expect(close).toHaveBeenCalledTimes(1);
  await userEvent.keyboard('r');
  const area = screen.getByLabelText('Respuesta') as HTMLTextAreaElement;
  expect(area).toHaveFocus();
  expect(area.value).toBe('');
});

it('mientras se escribe no actúan; Escape suelta la caja y vuelven a valer', async () => {
  setup();
  const area = screen.getByLabelText('Respuesta') as HTMLTextAreaElement;
  await userEvent.type(area, 'jet');
  expect(area.value).toBe('jet');
  expect(mockPush).not.toHaveBeenCalled();
  expect(take).not.toHaveBeenCalled();
  await userEvent.keyboard('{Escape}');
  expect(area).not.toHaveFocus();
  await userEvent.keyboard('t');
  expect(take).toHaveBeenCalledTimes(1);
});

it('con Ctrl o Cmd no son atajos: es el del navegador', async () => {
  setup();
  await userEvent.keyboard('{Control>}t{/Control}{Meta>}r{/Meta}');
  expect(take).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Respuesta')).not.toHaveFocus();
});

it('se apagan, se recuerda y se pueden volver a encender', async () => {
  const { unmount } = setup();
  await userEvent.click(screen.getByRole('button', { name: 'disable' }));
  expect(screen.getByText('off')).toBeInTheDocument();
  await userEvent.keyboard('jt');
  expect(mockPush).not.toHaveBeenCalled();
  expect(take).not.toHaveBeenCalled();
  expect(window.localStorage.getItem('alba.chat.shortcuts')).toBe('off');
  unmount();

  setup();
  expect(await screen.findByRole('button', { name: 'enable' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'enable' }));
  await userEvent.keyboard('t');
  expect(take).toHaveBeenCalledTimes(1);
});
