/** @jest-environment node */
/**
 * Los contadores de la barra del equipo (6/12): chats que esperan asesor sobre Mensajes y
 * solicitudes pendientes sobre Solicitudes, solo si se ven, y un fallo no tumba el marco.
 * SSOT: app/(staff)/_shell/staff-shell.tsx.
 */

import type { NavDestination } from '@/lib/nav/staff-nav';

const mockWaiting = jest.fn();
const mockPending = jest.fn();
const mockWarn = jest.fn();
let mockCapabilities: Map<string, unknown[]>;
let captured: NavDestination[] = [];

jest.mock('server-only', () => ({}));
jest.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
jest.mock('@/lib/authz/staff', () => ({ requireStaffSession: async () => undefined }));
jest.mock('@/lib/authz/request-context', () => ({
  getRequestContext: async () => ({
    institution: { id: 'inst-1', name: 'ALBA' },
    person: { id: 'p-1', givenName: 'Ana', familyName: 'Gómez' },
    capabilities: mockCapabilities,
  }),
}));
jest.mock('@/features/notifications/server/notifications.service', () => ({
  countUnread: async () => 0,
}));
jest.mock('@/features/messaging/server/conversations.service', () => ({
  countWaitingConversations: (...args: unknown[]) => mockWaiting(...args),
}));
jest.mock('@/features/requests/server/requests.service', () => ({
  countPendingRequests: (...args: unknown[]) => mockPending(...args),
}));
jest.mock('@/lib/observability/logger', () => ({ logger: { warn: (x: unknown) => mockWarn(x) } }));
jest.mock('@/components/organisms/side-nav', () => ({
  SideNav: ({ items }: { items: NavDestination[] }) => {
    captured = items;
    return null;
  },
}));

import { StaffShell } from '@/app/(staff)/_shell/staff-shell';

const scope = [{ institution: true }];
const countOf = (href: string) => captured.find((i) => i.href === href)?.count;

beforeEach(() => {
  jest.clearAllMocks();
  captured = [];
  mockWaiting.mockResolvedValue(3);
  mockPending.mockResolvedValue(2);
});

it('pone lo que espera sobre Mensajes y Solicitudes', async () => {
  mockCapabilities = new Map([['cohort.manage', scope]]);
  const element = await StaffShell({ children: null });
  (element.type as (p: unknown) => unknown)(element.props);
  expect(countOf('/mensajes')).toBe(3);
  expect(countOf('/solicitudes')).toBe(2);
  expect(mockWaiting).toHaveBeenCalledWith('inst-1');
  expect(mockPending).toHaveBeenCalledWith('inst-1');
});

it('sin `cohort.manage` no ve esos destinos y no se cuenta nada', async () => {
  mockCapabilities = new Map([['lesson.author', scope]]);
  const element = await StaffShell({ children: null });
  (element.type as (p: unknown) => unknown)(element.props);
  expect(captured.map((i) => i.href)).not.toContain('/solicitudes');
  expect(mockWaiting).not.toHaveBeenCalled();
  expect(mockPending).not.toHaveBeenCalled();
});

it('si una cuenta falla, ese destino va sin número y el otro sí lo lleva', async () => {
  mockCapabilities = new Map([['cohort.manage', scope]]);
  mockPending.mockRejectedValue(new Error('relation "AccessRequest" does not exist'));
  const element = await StaffShell({ children: null });
  (element.type as (p: unknown) => unknown)(element.props);
  expect(countOf('/solicitudes')).toBe(0);
  expect(countOf('/mensajes')).toBe(3);
  expect(mockWarn).toHaveBeenCalledWith(
    expect.objectContaining({ event: 'nav-requests-count-failed' })
  );
});
