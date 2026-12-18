/** @jest-environment node */
/** POST …/messages/audio (18/12): bytes con su tipo (web) o multipart con `file` (la app). */

import { NextRequest } from 'next/server';

const mockSendVoiceNote = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/features/messaging/server/conversations.service', () => ({
  sendVoiceNote: (...args: unknown[]) => mockSendVoiceNote(...args),
}));

import { getRequestContext } from '@/lib/authz/request-context';
import { POST } from '@/app/api/conversations/[conversationId]/messages/audio/route';

const mockContext = getRequestContext as jest.Mock;
const params = { params: Promise.resolve({ conversationId: 'conv-1' }) };
const url = (query = '') =>
  new URL(`/api/conversations/conv-1/messages/audio${query}`, 'http://localhost');

beforeEach(() => {
  jest.clearAllMocks();
  mockContext.mockResolvedValue({
    institution: { id: 'inst-1' },
    person: { id: 'staff-1' },
    capabilities: new Map([['cohort.manage', [{ institution: true }]]]),
  });
  mockSendVoiceNote.mockResolvedValue({ sent: true });
});

describe('POST …/messages/audio', () => {
  it('los bytes con su Content-Type, citando', async () => {
    const res = await POST(
      new NextRequest(url('?replyToId=cmmsg0000000000000000001'), {
        method: 'POST',
        headers: { 'content-type': 'audio/webm;codecs=opus' },
        body: new Uint8Array([1, 2, 3]),
      }),
      params
    );

    expect(res.status).toBe(200);
    const [input] = mockSendVoiceNote.mock.calls[0]!;
    expect(input).toMatchObject({
      institutionId: 'inst-1',
      actorId: 'staff-1',
      conversationId: 'conv-1',
      mime: 'audio/webm;codecs=opus',
      replyToId: 'cmmsg0000000000000000001',
    });
    expect(Array.from(input.bytes)).toEqual([1, 2, 3]);
  });

  it('desde la app: multipart con el archivo y su tipo', async () => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array([9, 8])], { type: 'audio/mp4' }), 'nota.m4a');

    const res = await POST(new NextRequest(url(), { method: 'POST', body: form }), params);

    expect(res.status).toBe(200);
    const [input] = mockSendVoiceNote.mock.calls[0]!;
    expect(input.mime).toBe('audio/mp4');
    expect(Array.from(input.bytes)).toEqual([9, 8]);
    expect(input.replyToId).toBeNull();
  });

  it('multipart sin archivo, una cita mal formada o más de 4 MB: 400 sin enviar', async () => {
    const empty = new FormData();
    empty.append('otro', 'x');
    const responses = await Promise.all([
      POST(new NextRequest(url(), { method: 'POST', body: empty }), params),
      POST(
        new NextRequest(url('?replyToId=no-es-cuid'), {
          method: 'POST',
          headers: { 'content-type': 'audio/ogg' },
          body: new Uint8Array([1]),
        }),
        params
      ),
      POST(
        new NextRequest(url(), {
          method: 'POST',
          headers: { 'content-type': 'audio/ogg', 'content-length': String(5 * 1024 * 1024) },
          body: new Uint8Array([1]),
        }),
        params
      ),
    ]);

    expect(responses.map((r) => r.status)).toEqual([400, 400, 400]);
    expect(mockSendVoiceNote).not.toHaveBeenCalled();
  });

  it('sin cohort.manage: 403', async () => {
    mockContext.mockResolvedValue({
      institution: { id: 'inst-1' },
      person: { id: 'est-1' },
      capabilities: new Map(),
    });
    const res = await POST(
      new NextRequest(url(), {
        method: 'POST',
        headers: { 'content-type': 'audio/ogg' },
        body: new Uint8Array([1]),
      }),
      params
    );
    expect(res.status).toBe(403);
    expect(mockSendVoiceNote).not.toHaveBeenCalled();
  });
});
