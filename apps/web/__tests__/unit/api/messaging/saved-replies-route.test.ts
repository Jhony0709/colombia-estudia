/** @jest-environment node */
/** GET /api/saved-replies (15/12): las del equipo y las sugeridas, para la app. */

import { NextRequest } from 'next/server';

const mockList = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: jest.fn() }));
jest.mock('@/features/messaging/server/saved-replies.service', () => ({
  createSavedReply: jest.fn(),
  listSavedReplies: (...a: unknown[]) => mockList(...a),
}));
jest.mock('@/features/messaging/server/facts.service', () => ({
  botContext: jest.fn(async () => ({})),
}));
jest.mock('@/features/messaging/quick-replies', () => ({
  quickReplies: () => [{ id: 'requisitos', text: 'Necesitas tu documento.' }],
}));

import { getRequestContext } from '@/lib/authz/request-context';
import { GET } from '@/app/api/saved-replies/route';

const mockContext = getRequestContext as jest.Mock;
const req = () => new NextRequest(new URL('/api/saved-replies', 'http://localhost'));
const params = { params: Promise.resolve({}) };

it('con cohort.manage da las dos listas; sin ella, 403', async () => {
  mockContext.mockResolvedValue({
    institution: { id: 'inst-1' },
    person: { id: 'staff-1' },
    capabilities: new Map([['cohort.manage', [{ institution: true }]]]),
  });
  mockList.mockResolvedValue([
    { id: 'r1', shortcut: 'horario', title: 'Horario', body: 'De 8 a 6.' },
  ]);
  const res = await GET(req(), params);
  expect((await res.json()).data).toEqual({
    team: [{ id: 'r1', shortcut: 'horario', title: 'Horario', body: 'De 8 a 6.' }],
    suggested: [{ id: 'requisitos', text: 'Necesitas tu documento.' }],
  });

  mockContext.mockResolvedValue({
    institution: { id: 'inst-1' },
    person: { id: 'per-1' },
    capabilities: new Map(),
  });
  expect((await GET(req(), params)).status).toBe(403);
});
