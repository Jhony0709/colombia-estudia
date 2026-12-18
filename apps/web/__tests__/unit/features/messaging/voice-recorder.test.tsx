/** @jest-environment jsdom */
/** La grabadora de notas de voz en `/mensajes` (18/12, Kris). */

import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VoiceRecorder } from '@/app/(staff)/mensajes/voice-recorder';
import { ReplyForm } from '@/app/(staff)/mensajes/conversation-actions';
import { ReplyTargetProvider } from '@/app/(staff)/mensajes/reply-target';
import { CHANNEL_FEATURES } from '@/features/messaging/channels';
import { pickRecordingType } from '@/features/messaging/voice-note';

jest.setTimeout(15_000);

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useFormatter: () => ({ dateTime: () => '' }),
}));
const refresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
const announce = jest.fn();
jest.mock('@/lib/a11y/announce', () => ({ useAnnounce: () => ({ announce }) }));

const stopTrack = jest.fn();
const getUserMedia = jest.fn();

class FakeRecorder {
  static isTypeSupported = (type: string) => type.startsWith('audio/webm');
  state: 'inactive' | 'recording' = 'inactive';
  mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(_stream: unknown, options: { mimeType: string }) {
    this.mimeType = options.mimeType;
  }
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['voz'], { type: this.mimeType }) });
    this.onstop?.();
  }
}

const fetchMock = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] });
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia },
    configurable: true,
  });
  (globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = FakeRecorder;
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: { sent: true } }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

function recorder(replyToId: string | null = null) {
  const onClose = jest.fn();
  const onSent = jest.fn();
  render(
    <VoiceRecorder
      conversationId="conv-1"
      type="audio/webm;codecs=opus"
      replyToId={replyToId}
      onClose={onClose}
      onSent={onSent}
    />
  );
  return { onClose, onSent };
}

describe('pickRecordingType', () => {
  it('Ogg, luego WebM, luego MP4; nada si no graba ninguno', () => {
    expect(pickRecordingType(() => true)).toBe('audio/ogg;codecs=opus');
    expect(pickRecordingType((t) => t.startsWith('audio/webm'))).toBe('audio/webm;codecs=opus');
    expect(pickRecordingType((t) => t === 'audio/mp4')).toBe('audio/mp4');
    expect(pickRecordingType(() => false)).toBeNull();
  });
});

describe('VoiceRecorder', () => {
  it('graba al abrirse y envía los bytes con su tipo, citando si hay cita', async () => {
    const { onSent } = recorder('cmmsg0000000000000000001');
    await waitFor(() => expect(announce).toHaveBeenCalledWith('recording'));
    expect(screen.getByRole('button', { name: 'discard' })).toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'send' }));

    await waitFor(() => expect(onSent).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/conversations/conv-1/messages/audio?replyToId=cmmsg0000000000000000001');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'audio/webm;codecs=opus' });
    expect((init.body as Blob).size).toBe(3);
    expect((init.body as Blob).type).toBe('audio/webm;codecs=opus');
    expect(stopTrack).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
    expect(announce).toHaveBeenCalledWith('sent');
  });

  it('descartar suelta el micrófono y no envía', async () => {
    const { onClose } = recorder();
    await waitFor(() => expect(announce).toHaveBeenCalledWith('recording'));
    await userEvent.click(screen.getByRole('button', { name: 'discard' }));
    expect(onClose).toHaveBeenCalled();
    expect(stopTrack).toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sin permiso del micrófono lo dice y no deja enviar', async () => {
    getUserMedia.mockRejectedValue(new Error('NotAllowedError'));
    recorder();
    expect(await screen.findByRole('alert')).toHaveTextContent('denied');
    expect(screen.getByRole('button', { name: 'send' })).toBeDisabled();
  });

  it('si el servidor la rechaza, muestra el error y deja reintentar', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: { message: 'Pasaron más de 24 horas' } }),
    });
    const { onSent } = recorder();
    await waitFor(() => expect(announce).toHaveBeenCalledWith('recording'));
    await userEvent.click(screen.getByRole('button', { name: 'send' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(onSent).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'send' }));
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('ReplyForm: el micrófono', () => {
  function form() {
    render(
      <ReplyTargetProvider>
        <ReplyForm conversationId="conv-1" features={CHANNEL_FEATURES.WHATSAPP} />
      </ReplyTargetProvider>
    );
  }

  it('con la caja vacía ocupa el lugar de enviar; al escribir vuelve enviar', async () => {
    form();
    await screen.findByRole('button', { name: 'voice.record' });
    expect(screen.queryByRole('button', { name: 'send' })).toBeNull();
    await userEvent.type(screen.getByLabelText('replyLabel'), 'Hola');
    expect(screen.queryByRole('button', { name: 'voice.record' })).toBeNull();
    expect(screen.getByRole('button', { name: 'send' })).toBeEnabled();
  });

  it('al tocarlo abre la grabadora en lugar de la caja', async () => {
    form();
    await userEvent.click(await screen.findByRole('button', { name: 'voice.record' }));
    await act(async () => undefined);
    expect(screen.queryByLabelText('replyLabel')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'discard' })).toBeInTheDocument();
  });

  it('sin grabadora en el navegador no aparece', () => {
    delete (globalThis as unknown as { MediaRecorder?: unknown }).MediaRecorder;
    form();
    expect(screen.queryByRole('button', { name: 'voice.record' })).toBeNull();
    expect(screen.getByRole('button', { name: 'send' })).toBeDisabled();
  });
});
