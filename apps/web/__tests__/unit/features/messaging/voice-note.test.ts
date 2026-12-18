/** @jest-environment node */
/** Notas de voz desde `/mensajes` (18/12, Kris): se guardan, salen por WhatsApp y quedan en el chat. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const prisma = {
  conversation: { findFirst: jest.fn(), update: jest.fn() },
  conversationMessage: { create: jest.fn(), findFirst: jest.fn() },
  institution: { findUnique: jest.fn() },
  $transaction: jest.fn(async (ops: unknown[]) => ops),
};
const mockSendAudio = jest.fn();
const mockSendText = jest.fn();
const mockPut = jest.fn();
const mockRemove = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({
  get prisma() {
    return prisma;
  },
  createTenantClient: () => ({}),
}));
jest.mock('@/lib/whatsapp/cloud-api', () => ({
  SERVICE_WINDOW_MS: 24 * 60 * 60 * 1000,
  sendText: (...a: unknown[]) => mockSendText(...a),
  sendAudio: (...a: unknown[]) => mockSendAudio(...a),
  sendButtons: jest.fn(),
  sendTemplate: jest.fn(),
}));
jest.mock('@/lib/media/storage', () => ({
  objectPath: ({ institutionId, id, extension }: Record<string, string>) =>
    `institutions/${institutionId}/chat/${id}.${extension}`,
  putBytes: (...a: unknown[]) => mockPut(...a),
  removeObjects: (...a: unknown[]) => mockRemove(...a),
  createReadUrl: jest.fn(),
}));
jest.mock('@/features/billing/server/account.service', () => ({}));
jest.mock('@/features/billing/server/component-charge.service', () => ({}));
jest.mock('@/features/requests/server/service-requests.service', () => ({}));
jest.mock('@/lib/billing/bold', () => ({ isBoldConfigured: () => false }));

import { sendVoiceNote } from '@/features/messaging/server/conversations.service';

const NOW = new Date('2026-12-18T15:00:00.000Z');
const webm = new Uint8Array(
  readFileSync(join(__dirname, '../../media/fixtures/tono-1200ms.webm'))
) as Uint8Array<ArrayBuffer>;
const BASE = {
  institutionId: 'inst-1',
  actorId: 'staff-1',
  conversationId: 'conv-1',
  now: NOW,
};
const open = (overrides: Record<string, unknown> = {}) => ({
  id: 'conv-1',
  channel: 'WHATSAPP',
  contact: '573001112233',
  status: 'OPEN',
  assignedToId: 'staff-1',
  lastInboundAt: new Date(NOW.getTime() - 5 * 60_000),
  assignedTo: null,
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  prisma.conversation.findFirst.mockResolvedValue(open());
  prisma.institution.findUnique.mockResolvedValue({ whatsappPhoneNumberId: 'pn-1' });
  mockSendAudio.mockResolvedValue({ sent: true, id: 'wamid.voz' });
  mockPut.mockResolvedValue(undefined);
  mockRemove.mockResolvedValue(undefined);
});

describe('sendVoiceNote', () => {
  it('la de Chrome sale como Ogg, se guarda y queda en el chat como audio', async () => {
    expect(await sendVoiceNote({ ...BASE, bytes: webm, mime: 'audio/webm;codecs=opus' })).toEqual({
      sent: true,
    });

    const [to, bytes, mime, phone, quoted] = mockSendAudio.mock.calls[0]!;
    expect([to, mime, phone, quoted]).toEqual(['573001112233', 'audio/ogg', 'pn-1', undefined]);
    expect(new TextDecoder().decode((bytes as Uint8Array).subarray(0, 4))).toBe('OggS');
    const [path, , stored] = mockPut.mock.calls[0]!;
    expect(path).toMatch(/^institutions\/inst-1\/chat\/[\w-]+\.ogg$/);
    expect(stored).toBe('audio/ogg');
    expect(prisma.conversationMessage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        direction: 'OUTBOUND',
        authorId: 'staff-1',
        body: '[audio]',
        externalId: 'wamid.voz',
        mediaType: 'audio',
        mediaMime: 'audio/ogg',
        mediaPath: path,
      }),
    });
  });

  it('la de Safari (MP4) sale tal cual', async () => {
    const mp4 = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]) as Uint8Array<ArrayBuffer>;
    await sendVoiceNote({ ...BASE, bytes: mp4, mime: 'audio/mp4' });
    expect(mockSendAudio.mock.calls[0]![1]).toBe(mp4);
    expect(mockSendAudio.mock.calls[0]![2]).toBe('audio/mp4');
    expect(mockPut.mock.calls[0]![0]).toMatch(/\.m4a$/);
  });

  it('cita el mensaje con su wamid', async () => {
    prisma.conversationMessage.findFirst.mockResolvedValue({ id: 'm-in', externalId: 'wamid.in' });
    await sendVoiceNote({ ...BASE, bytes: webm, mime: 'audio/webm', replyToId: 'm-in' });
    expect(mockSendAudio.mock.calls[0]![4]).toBe('wamid.in');
  });

  it('si WhatsApp no la acepta, se borra y no queda como enviada', async () => {
    mockSendAudio.mockResolvedValue({ sent: false, reason: 'upload_http_400' });
    await expect(sendVoiceNote({ ...BASE, bytes: webm, mime: 'audio/webm' })).rejects.toThrow(
      'upload_http_400'
    );
    expect(mockRemove).toHaveBeenCalledWith([mockPut.mock.calls[0]![0]]);
    expect(prisma.conversationMessage.create).not.toHaveBeenCalled();
  });

  it('solo quien tomó el chat y dentro de las 24 h', async () => {
    prisma.conversation.findFirst.mockResolvedValue(open({ assignedToId: 'staff-2' }));
    await expect(sendVoiceNote({ ...BASE, bytes: webm, mime: 'audio/webm' })).rejects.toMatchObject(
      { code: 'CONFLICT' }
    );
    prisma.conversation.findFirst.mockResolvedValue(
      open({ lastInboundAt: new Date(NOW.getTime() - 25 * 60 * 60_000) })
    );
    await expect(sendVoiceNote({ ...BASE, bytes: webm, mime: 'audio/webm' })).rejects.toThrow(
      '24 horas'
    );
    expect(mockPut).not.toHaveBeenCalled();
    expect(mockSendAudio).not.toHaveBeenCalled();
  });

  it('rechaza otro formato, una nota vacía o una grabación ilegible', async () => {
    const empty = new Uint8Array(0) as Uint8Array<ArrayBuffer>;
    const junk = new TextEncoder().encode('no es audio') as Uint8Array<ArrayBuffer>;
    await expect(sendVoiceNote({ ...BASE, bytes: webm, mime: 'audio/wav' })).rejects.toThrow(
      'Formato'
    );
    await expect(sendVoiceNote({ ...BASE, bytes: empty, mime: 'audio/ogg' })).rejects.toThrow(
      'vacía'
    );
    await expect(sendVoiceNote({ ...BASE, bytes: junk, mime: 'audio/webm' })).rejects.toThrow(
      'leer la grabación'
    );
    expect(mockSendAudio).not.toHaveBeenCalled();
  });
});
