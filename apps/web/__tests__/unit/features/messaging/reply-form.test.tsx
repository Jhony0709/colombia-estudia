/** @jest-environment jsdom */
/**
 * Responder en `/mensajes` a la manera del canal (22/11): formato, cita y botones.
 * SSOT: app/(staff)/mensajes/conversation-actions.tsx, reply-target.tsx, message-text.tsx.
 */

import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CHANNEL_FEATURES } from '@/features/messaging/channels';
import { ReplyForm } from '@/app/(staff)/mensajes/conversation-actions';
import { QuoteButton, ReplyTargetProvider } from '@/app/(staff)/mensajes/reply-target';
import { MessageText } from '@/app/(staff)/mensajes/message-text';

jest.setTimeout(15_000);

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock('@/lib/a11y/announce', () => ({ useAnnounce: () => ({ announce: jest.fn() }) }));

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock
    .mockReset()
    .mockResolvedValue({ ok: true, json: async () => ({ data: { sent: true } }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

function setup() {
  return render(
    <ReplyTargetProvider>
      <QuoteButton id="cmmsg0000000000000000001" body="¿Cuándo empiezo?" author="Laura" />
      <ReplyForm conversationId="conv-1" features={CHANNEL_FEATURES.WHATSAPP} />
    </ReplyTargetProvider>
  );
}

it('la negrita envuelve la selección con *', async () => {
  setup();
  const area = screen.getByLabelText('replyLabel') as HTMLTextAreaElement;
  await userEvent.type(area, 'hola mundo');
  area.setSelectionRange(5, 10);
  // 8/12: el formato va detrás de «+», como en WhatsApp.
  expect(screen.queryByRole('button', { name: 'format.bold' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'more' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'formatShow' }));
  await userEvent.click(screen.getByRole('button', { name: 'format.bold' }));
  expect(area.value).toBe('hola *mundo*');
  expect(screen.getByText('preview')).toBeInTheDocument();
});

it('envía la cita y los botones con el texto', async () => {
  setup();
  await userEvent.click(screen.getByRole('button', { name: 'quote' }));
  expect(screen.getByText('replyingTo Laura')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('replyLabel'), '¿El martes?');
  await userEvent.click(screen.getByRole('button', { name: 'more' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'addButtons' }));
  await userEvent.type(screen.getByLabelText('buttonLabel 1'), 'Sí');
  await userEvent.click(screen.getByRole('button', { name: 'anotherButton' }));
  await userEvent.type(screen.getByLabelText('buttonLabel 2'), 'No');
  await userEvent.click(screen.getByRole('button', { name: 'send' }));

  expect(fetchMock).toHaveBeenCalledWith('/api/conversations/conv-1/messages', expect.anything());
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
    body: '¿El martes?',
    replyToId: 'cmmsg0000000000000000001',
    buttons: ['Sí', 'No'],
  });
  expect(screen.queryByText('replyingTo Laura')).not.toBeInTheDocument();
});

it('el hilo pinta el formato de WhatsApp, y el texto plano tal cual', () => {
  const { container, rerender } = render(
    <MessageText text={'*Hola* _Ana_\n- uno'} format="whatsapp" />
  );
  expect(container.querySelector('strong')?.textContent).toBe('Hola');
  expect(container.querySelector('em')?.textContent).toBe('Ana');
  rerender(<MessageText text="*Hola*" format={null} />);
  expect(container.querySelector('strong')).toBeNull();
});

it('una respuesta rápida va a la caja y no pisa lo que ya había (6/12)', async () => {
  render(
    <ReplyTargetProvider>
      <ReplyForm
        conversationId="conv-1"
        features={CHANNEL_FEATURES.WHATSAPP}
        quickReplies={[
          { id: 'programas', text: 'Cada etapa vale $90.000.' },
          { id: 'requisitos', text: 'Tener 15 años.' },
        ]}
      />
    </ReplyTargetProvider>
  );
  const area = screen.getByLabelText('replyLabel') as HTMLTextAreaElement;
  // 8/12: en un menú flotante, no en fila: ocupaban tres renglones sobre la caja.
  expect(screen.queryByRole('menuitem', { name: /quick.items/ })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'quick.label' }));
  expect(screen.getAllByRole('menuitem', { name: /quick.items/ })).toHaveLength(2);
  await userEvent.click(screen.getByRole('menuitem', { name: /quick.items.programas/ }));
  expect(area.value).toBe('Cada etapa vale $90.000.');
  await userEvent.click(screen.getByRole('button', { name: 'quick.label' }));
  await userEvent.click(screen.getByRole('menuitem', { name: /quick.items.requisitos/ }));
  expect(area.value).toBe('Cada etapa vale $90.000.\n\nTener 15 años.');
  // Nada se envía solo: lo manda quien atiende.
  expect(fetchMock).not.toHaveBeenCalled();
});

it('sin respuestas rápidas no pinta su botón', () => {
  setup();
  expect(screen.queryByRole('button', { name: 'quick.label' })).toBeNull();
});

it('«/atajo» filtra las respuestas: del equipo y sugeridas; Enter la pone en la caja', async () => {
  render(
    <ReplyTargetProvider>
      <ReplyForm
        conversationId="conv-1"
        features={CHANNEL_FEATURES.WHATSAPP}
        quickReplies={[{ id: 'programas', text: 'Cada etapa vale $90.000.' }]}
        teamReplies={[
          {
            id: 'r1',
            shortcut: 'horario',
            title: 'Horario',
            body: 'Atendemos de 8 a 6.',
            buttons: [],
          },
        ]}
      />
    </ReplyTargetProvider>
  );
  const area = screen.getByLabelText('replyLabel') as HTMLTextAreaElement;
  await userEvent.type(area, '/');
  expect(screen.getAllByRole('option')).toHaveLength(2);
  expect(area).toHaveAttribute('aria-controls', 'chat-quick-list');

  await userEvent.type(area, 'hor');
  expect(screen.getAllByRole('option')).toHaveLength(1);
  expect(area).toHaveAttribute('aria-activedescendant', 'chat-quick-0');
  await userEvent.keyboard('{Enter}');
  expect(area.value).toBe('Atendemos de 8 a 6.');
  expect(screen.queryByRole('listbox')).toBeNull();
});

it('una plantilla con botones (19/12) los deja puestos para ajustarlos y salen con el mensaje', async () => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: { sent: true } }) });
  render(
    <ReplyTargetProvider>
      <ReplyForm
        conversationId="conv-1"
        features={CHANNEL_FEATURES.WHATSAPP}
        teamReplies={[
          {
            id: 'r2',
            shortcut: 'seguir',
            title: '¿Seguimos?',
            body: '¿Te matriculo?',
            buttons: ['Sí', 'Todavía no'],
          },
        ]}
      />
    </ReplyTargetProvider>
  );
  const area = screen.getByLabelText('replyLabel') as HTMLTextAreaElement;
  await userEvent.type(area, '/seg');
  await userEvent.keyboard('{Enter}');
  expect(area.value).toBe('¿Te matriculo?');
  expect(screen.getByLabelText('buttonLabel 1')).toHaveValue('Sí');
  expect(screen.getByLabelText('buttonLabel 2')).toHaveValue('Todavía no');
  await userEvent.click(screen.getByRole('button', { name: 'send' }));
  const [, init] = fetchMock.mock.calls.at(-1)!;
  expect(JSON.parse(init.body)).toMatchObject({
    body: '¿Te matriculo?',
    buttons: ['Sí', 'Todavía no'],
  });
});

it('Escape cierra la lista y lo escrito se queda; «/» en medio del texto no abre nada', async () => {
  render(
    <ReplyTargetProvider>
      <ReplyForm
        conversationId="conv-1"
        features={CHANNEL_FEATURES.WHATSAPP}
        quickReplies={[{ id: 'programas', text: 'Cada etapa vale $90.000.' }]}
      />
    </ReplyTargetProvider>
  );
  const area = screen.getByLabelText('replyLabel') as HTMLTextAreaElement;
  await userEvent.type(area, '/pro');
  expect(screen.getByRole('listbox')).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(area.value).toBe('/pro');
  await userEvent.clear(area);
  await userEvent.type(area, 'a/b');
  expect(area.value).toBe('a/b');
  expect(screen.queryByRole('listbox')).toBeNull();
});

it('«Cerrar chat» va en «+» y pide confirmación; la tecla E llega al mismo sitio', async () => {
  setup();
  await userEvent.click(screen.getByRole('button', { name: 'more' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'close' }));
  expect(screen.getByRole('button', { name: 'confirmClose' })).toHaveFocus();
  await userEvent.click(screen.getByRole('button', { name: 'cancel' }));
  expect(screen.queryByRole('button', { name: 'confirmClose' })).toBeNull();
  act(() => document.querySelector<HTMLElement>('[data-shortcut="close"]')?.click());
  await userEvent.click(await screen.findByRole('button', { name: 'confirmClose' }));
  expect(fetchMock).toHaveBeenCalledWith('/api/conversations/conv-1/close', expect.anything());
});

it('en pantalla táctil «/» se escribe y la caja no se bloquea mientras sale el mensaje', async () => {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({ matches: query === '(pointer: coarse)' })) as never;
  let release: (v: unknown) => void = () => undefined;
  fetchMock.mockReturnValueOnce(new Promise((r) => (release = r)));
  try {
    render(
      <ReplyTargetProvider>
        <ReplyForm
          conversationId="conv-1"
          features={CHANNEL_FEATURES.WHATSAPP}
          quickReplies={[{ id: 'programas', text: 'Cada etapa vale $90.000.' }]}
        />
      </ReplyTargetProvider>
    );
    const area = screen.getByLabelText('replyLabel') as HTMLTextAreaElement;
    await userEvent.type(area, '/hola');
    expect(area.value).toBe('/hola');
    expect(screen.queryByRole('menuitem')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'send' }));
    expect(area).toBeEnabled();
    await userEvent.type(area, ' y algo más');
    release({ ok: true, json: async () => ({ data: { sent: true } }) });
    await screen.findByDisplayValue('y algo más');
  } finally {
    window.matchMedia = original;
  }
});
