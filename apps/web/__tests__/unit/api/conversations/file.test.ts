/** @jest-environment node */
/** GET …/file (19/12): la ficha del chat para la app, con lo que puede hacer quien mira. */

import { NextRequest } from 'next/server';

const mockConversation = jest.fn();
const mockFile = jest.fn();
const mockContinue = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/features/messaging/server/conversations.service', () => ({
  getConversation: (...a: unknown[]) => mockConversation(...a),
}));
jest.mock('@/features/messaging/server/student-file.service', () => ({
  studentFileOf: (...a: unknown[]) => mockFile(...a),
}));
jest.mock('@/features/learn/server/continue.service', () => ({
  pendingContinueOf: (...a: unknown[]) => mockContinue(...a),
}));

import { getRequestContext } from '@/lib/authz/request-context';
import { GET } from '@/app/api/conversations/[conversationId]/file/route';

const mockContext = getRequestContext as jest.Mock;
const staff = (caps: string[]) => ({
  institution: { id: 'inst-1' },
  person: { id: 'staff-1' },
  capabilities: new Map(caps.map((c) => [c, [{ institution: true }]])),
});
const params = { params: Promise.resolve({ conversationId: 'conv-1' }) };
const req = () => new NextRequest(new URL('/api/conversations/conv-1/file', 'http://localhost'));

beforeEach(() => jest.clearAllMocks());

describe('GET /api/conversations/[id]/file', () => {
  it('la ficha y la solicitud de la persona enlazada; cartera solo con billing.manage', async () => {
    mockContext.mockResolvedValue(staff(['cohort.manage', 'people.manage']));
    mockConversation.mockResolvedValue({ id: 'conv-1', personId: 'p-1' });
    mockFile.mockResolvedValue({ enrollment: null, more: 0, account: null, route: null });
    mockContinue.mockResolvedValue({ requestId: 'r-1' });

    const res = await GET(req(), params);

    expect((await res.json()).data).toEqual({
      file: { enrollment: null, more: 0, account: null, route: null },
      wantsToContinue: { requestId: 'r-1' },
      can: { createPerson: true, charge: false, enroll: true },
    });
    expect(mockFile).toHaveBeenCalledWith({
      institutionId: 'inst-1',
      personId: 'p-1',
      withAccount: false,
    });
  });

  it('sin persona enlazada: sin ficha', async () => {
    mockContext.mockResolvedValue(staff(['cohort.manage', 'billing.manage']));
    mockConversation.mockResolvedValue({ id: 'conv-1', personId: null });
    const data = (await (await GET(req(), params)).json()).data;
    expect(data.file).toBeNull();
    expect(data.wantsToContinue).toBeNull();
    expect(mockFile).not.toHaveBeenCalled();
  });

  it('si la ficha falla, responde sin ella', async () => {
    mockContext.mockResolvedValue(staff(['cohort.manage']));
    mockConversation.mockResolvedValue({ id: 'conv-1', personId: 'p-1' });
    mockFile.mockRejectedValue(new Error('db'));
    mockContinue.mockResolvedValue(null);
    const res = await GET(req(), params);
    expect(res.status).toBe(200);
    expect((await res.json()).data.file).toBeNull();
  });

  it('chat que no existe: 404; sin cohort.manage: 403', async () => {
    mockContext.mockResolvedValue(staff(['cohort.manage']));
    mockConversation.mockResolvedValue(null);
    expect((await GET(req(), params)).status).toBe(404);
    mockContext.mockResolvedValue(staff([]));
    expect((await GET(req(), params)).status).toBe(403);
  });
});
