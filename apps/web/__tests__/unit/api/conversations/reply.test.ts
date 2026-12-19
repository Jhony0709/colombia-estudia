/** @jest-environment node */
/** POST …/messages (19/12): los botones de respuesta llegan a WhatsApp con títulos distintos. */

import { NextRequest } from 'next/server';

const mockReply = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/features/messaging/server/conversations.service', () => ({
  replyToConversation: (...args: unknown[]) => mockReply(...args),
}));

import { getRequestContext } from '@/lib/authz/request-context';
import { POST } from '@/app/api/conversations/[conversationId]/messages/route';

const mockContext = getRequestContext as jest.Mock;
const params = { params: Promise.resolve({ conversationId: 'conv-1' }) };
const post = (body: unknown) =>
  POST(
    new NextRequest(new URL('/api/conversations/conv-1/messages', 'http://localhost'), {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'content-type': 'application/json' },
    }),
    params
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockContext.mockResolvedValue({
    institution: { id: 'inst-1' },
    person: { id: 'staff-1' },
    capabilities: new Map([['cohort.manage', [{ institution: true }]]]),
  });
  mockReply.mockResolvedValue({ sent: true });
});

describe('POST …/messages', () => {
  it('envía los botones', async () => {
    const res = await post({ body: '¿Seguimos?', buttons: ['Sí', 'No'] });
    expect(res.status).toBe(200);
    expect(mockReply).toHaveBeenCalledWith(expect.objectContaining({ buttons: ['Sí', 'No'] }));
  });

  it('rechaza dos botones iguales, sin importar mayúsculas', async () => {
    const res = await post({ body: '¿Seguimos?', buttons: ['Sí', 'sí '] });
    expect(res.status).toBe(400);
    expect(mockReply).not.toHaveBeenCalled();
  });

  it('rechaza un botón vacío', async () => {
    expect((await post({ body: '¿Seguimos?', buttons: ['Sí', '  '] })).status).toBe(400);
    expect(mockReply).not.toHaveBeenCalled();
  });
});
