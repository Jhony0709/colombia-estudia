/** @jest-environment node */
/**
 * WhatsApp Cloud API (5/11): el reto de suscripción, la firma de cada evento y qué mensajes se
 * leen. SSOT: lib/whatsapp/cloud-api.ts.
 */

import { createHmac } from 'node:crypto';
import {
  downloadMedia,
  inboundMessages,
  sendAudio,
  sendText,
  verifyChallenge,
  verifySignature,
} from '@/lib/whatsapp/cloud-api';

beforeEach(() => {
  process.env.WHATSAPP_VERIFY_TOKEN = 'token-1';
  process.env.WHATSAPP_APP_SECRET = 'secreto';
});

afterEach(() => {
  delete process.env.WHATSAPP_VERIFY_TOKEN;
  delete process.env.WHATSAPP_APP_SECRET;
});

describe('verifyChallenge', () => {
  it('devuelve el reto solo con el token correcto', () => {
    const ok = new URLSearchParams({
      'hub.mode': 'subscribe',
      'hub.verify_token': 'token-1',
      'hub.challenge': '42',
    });
    expect(verifyChallenge(ok)).toBe('42');
    ok.set('hub.verify_token', 'otro');
    expect(verifyChallenge(ok)).toBeNull();
  });

  it('sin token configurado no suscribe a nadie', () => {
    delete process.env.WHATSAPP_VERIFY_TOKEN;
    const params = new URLSearchParams({ 'hub.mode': 'subscribe', 'hub.challenge': '42' });
    expect(verifyChallenge(params)).toBeNull();
  });
});

describe('verifySignature', () => {
  const body = '{"entry":[]}';
  const sign = (secret: string) =>
    `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

  it('acepta la firma con el secreto de la app y rechaza las demás', () => {
    expect(verifySignature(body, sign('secreto'))).toBe(true);
    expect(verifySignature(body, sign('otro'))).toBe(false);
    expect(verifySignature(`${body} `, sign('secreto'))).toBe(false);
    expect(verifySignature(body, null)).toBe(false);
    expect(verifySignature(body, 'sha256=abc')).toBe(false);
  });

  it('sin secreto configurado no confía en nada', () => {
    delete process.env.WHATSAPP_APP_SECRET;
    expect(verifySignature(body, sign('secreto'))).toBe(false);
  });
});

describe('inboundMessages', () => {
  it('lee los mensajes, con el nombre del perfil y el número que recibió; no los estados', () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: 'pn-1' },
                contacts: [{ wa_id: '573001112233', profile: { name: 'Laura' } }],
                messages: [
                  {
                    id: 'wamid.1',
                    from: '573001112233',
                    timestamp: '1793900000',
                    type: 'text',
                    text: { body: 'Hola' },
                  },
                  { id: 'wamid.2', from: '573001112233', type: 'image' },
                ],
                statuses: [{ id: 'wamid.0', status: 'read' }],
              },
            },
          ],
        },
      ],
    };
    expect(inboundMessages(payload)).toEqual([
      {
        id: 'wamid.1',
        from: '573001112233',
        name: 'Laura',
        phoneNumberId: 'pn-1',
        text: 'Hola',
        choiceId: null,
        replyToExternalId: null,
        media: null,
        at: new Date(1793900000 * 1000),
      },
      {
        id: 'wamid.2',
        from: '573001112233',
        name: 'Laura',
        phoneNumberId: 'pn-1',
        text: '[image]',
        choiceId: null,
        replyToExternalId: null,
        media: null,
        at: expect.any(Date),
      },
    ]);
    expect(inboundMessages(null)).toEqual([]);
  });
});

// 27/11: el archivo viaja con su id para bajarlo; el texto sigue siendo `[audio]` para el bot.
describe('inboundMessages: archivos', () => {
  const one = (m: Record<string, unknown>) =>
    inboundMessages({
      entry: [{ changes: [{ value: { metadata: { phone_number_id: 'pn-1' }, messages: [m] } }] }],
    })[0];

  it('una nota de voz trae su id y su tipo', () => {
    expect(
      one({
        id: 'wamid.a',
        from: '573001112233',
        type: 'audio',
        audio: { id: 'media-1', mime_type: 'audio/ogg; codecs=opus', voice: true },
      })
    ).toMatchObject({
      text: '[audio]',
      media: { id: 'media-1', type: 'audio', mime: 'audio/ogg; codecs=opus', filename: null },
    });
  });

  it('un documento trae su nombre y su leyenda', () => {
    expect(
      one({
        id: 'wamid.d',
        from: '573001112233',
        type: 'document',
        document: {
          id: 'media-2',
          mime_type: 'application/pdf',
          filename: 'cedula.pdf',
          caption: 'Mi cédula',
        },
      })?.media
    ).toEqual({
      id: 'media-2',
      type: 'document',
      mime: 'application/pdf',
      filename: 'cedula.pdf',
      caption: 'Mi cédula',
    });
  });
});

describe('inboundMessages: el menú', () => {
  it('una opción de la lista trae su id y su título', () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: 'pn-1' },
                messages: [
                  {
                    id: 'wamid.3',
                    from: '573001112233',
                    timestamp: '1793900000',
                    type: 'interactive',
                    interactive: { list_reply: { id: 'asesor', title: 'Hablar con un asesor' } },
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    expect(inboundMessages(payload)[0]).toMatchObject({
      choiceId: 'asesor',
      text: 'Hablar con un asesor',
      name: null,
    });
  });
});

describe('inboundMessages: reacciones', () => {
  it('un 👍 a un mensaje no cuenta como mensaje', () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                messages: [{ id: 'wamid.4', from: '573001112233', type: 'reaction' }],
              },
            },
          ],
        },
      ],
    };
    expect(inboundMessages(payload)).toEqual([]);
  });
});

describe('responder citando (22/11)', () => {
  it('lee el mensaje que citó', () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: 'wamid.9',
                    from: '573001112233',
                    type: 'text',
                    text: { body: 'Sí' },
                    context: { id: 'wamid.8' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };
    expect(inboundMessages(payload)[0]).toMatchObject({ replyToExternalId: 'wamid.8' });
  });

  it('envía la cita como `context.message_id`; sin cita, no la manda', async () => {
    process.env.WHATSAPP_ACCESS_TOKEN = 'tok';
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ messages: [{ id: 'wamid.out' }] }), { status: 200 })
      );
    await sendText('573001112233', 'Hola', 'pn-1', 'wamid.8');
    await sendText('573001112233', 'Hola', 'pn-1');
    const bodies = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
    expect(bodies[0]).toMatchObject({ context: { message_id: 'wamid.8' }, type: 'text' });
    expect(bodies[1]).not.toHaveProperty('context');
    fetchMock.mockRestore();
    delete process.env.WHATSAPP_ACCESS_TOKEN;
  });
});

// 27/11: el archivo se pide en dos pasos, los dos con el token; sin token o muy grande, nada.
describe('downloadMedia', () => {
  const fetchMock = jest.fn();
  const json = (body: unknown, ok = true) => ({ ok, json: async () => body });

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    process.env.WHATSAPP_ACCESS_TOKEN = 'tok';
  });
  afterEach(() => delete process.env.WHATSAPP_ACCESS_TOKEN);

  it('pide la URL del archivo y luego el archivo, con el token en los dos', async () => {
    const bytes = new ArrayBuffer(4);
    fetchMock
      .mockResolvedValueOnce(
        json({ url: 'https://lookaside.test/f', mime_type: 'audio/ogg', file_size: 4 })
      )
      .mockResolvedValueOnce({ ok: true, arrayBuffer: async () => bytes, headers: new Headers() });

    expect(await downloadMedia('media-1')).toEqual({ bytes, mime: 'audio/ogg' });
    expect(fetchMock.mock.calls[0][0]).toBe('https://graph.facebook.com/v23.0/media-1');
    expect(fetchMock.mock.calls[1][0]).toBe('https://lookaside.test/f');
    for (const [, init] of fetchMock.mock.calls) {
      expect(init.headers).toEqual({ Authorization: 'Bearer tok' });
    }
  });

  it('sin token no llama a Meta', async () => {
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    expect(await downloadMedia('media-1')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('si Meta ya no lo tiene, nulo', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: {} }, false));
    expect(await downloadMedia('media-1')).toBeNull();
  });

  it('más de 20 MB no se baja', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ url: 'https://lookaside.test/f', mime_type: 'video/mp4', file_size: 21 * 1024 * 1024 })
    );
    expect(await downloadMedia('media-1')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('si el archivo llega más grande de lo anunciado, tampoco', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ url: 'https://lookaside.test/f', mime_type: 'audio/ogg' }))
      .mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(21 * 1024 * 1024),
        headers: new Headers(),
      });
    expect(await downloadMedia('media-1')).toBeNull();
  });
});

// 18/12: la nota de voz se sube a Meta y se manda por su id.
describe('sendAudio', () => {
  const fetchMock = jest.fn();
  const json = (body: unknown, ok = true) => ({
    ok,
    status: ok ? 200 : 400,
    json: async () => body,
  });
  const bytes = new Uint8Array([79, 103, 103, 83]);

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    process.env.WHATSAPP_ACCESS_TOKEN = 'tok';
  });
  afterEach(() => delete process.env.WHATSAPP_ACCESS_TOKEN);

  it('sube el archivo y envía el audio con la cita', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ id: 'media-9' }))
      .mockResolvedValueOnce(json({ messages: [{ id: 'wamid.voz' }] }));

    expect(await sendAudio('573001112233', bytes, 'audio/ogg', 'pn-1', 'wamid.in')).toEqual({
      sent: true,
      id: 'wamid.voz',
    });
    const [uploadUrl, upload] = fetchMock.mock.calls[0];
    expect(uploadUrl).toBe('https://graph.facebook.com/v23.0/pn-1/media');
    expect(upload.headers).toEqual({ Authorization: 'Bearer tok' });
    const form = upload.body as FormData;
    expect(form.get('messaging_product')).toBe('whatsapp');
    expect(form.get('type')).toBe('audio/ogg');
    expect((form.get('file') as File).name).toBe('nota.ogg');
    const [sendUrl, sent] = fetchMock.mock.calls[1];
    expect(sendUrl).toBe('https://graph.facebook.com/v23.0/pn-1/messages');
    expect(JSON.parse(sent.body)).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '573001112233',
      context: { message_id: 'wamid.in' },
      type: 'audio',
      audio: { id: 'media-9', voice: true },
    });
  });

  it('el MP4 de Safari o de la app sale como archivo de audio, sin `voice`', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ id: 'media-10' }))
      .mockResolvedValueOnce(json({ messages: [{ id: 'wamid.m4a' }] }));
    await sendAudio('573001112233', bytes, 'audio/mp4', 'pn-1');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).audio).toEqual({ id: 'media-10' });
    expect((fetchMock.mock.calls[0][1].body as FormData).get('type')).toBe('audio/mp4');
  });

  it('si Meta no recibe el archivo, no envía nada', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { message: 'Formato no admitido' } }, false));
    expect(await sendAudio('573001112233', bytes, 'audio/mp4', 'pn-1')).toEqual({
      sent: false,
      reason: 'Formato no admitido',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sin token no llama a Meta', async () => {
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    expect(await sendAudio('573001112233', bytes, 'audio/ogg', 'pn-1')).toEqual({
      sent: false,
      reason: 'not_configured',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
