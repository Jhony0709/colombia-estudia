/** @jest-environment node */
/** Los documentos de una persona (14/12): ella misma o `people.manage`. */

const mockContext = jest.fn();
const mockCount = jest.fn();
jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({
  createTenantClient: () => ({ enrollment: { count: (...a: unknown[]) => mockCount(...a) } }),
}));
jest.mock('@/lib/authz/request-context', () => ({ getRequestContext: () => mockContext() }));

import { documentActor } from '@/lib/http/document-access';

const ctx = (personId: string | null, caps: Array<[string, unknown[]]> = []) => ({
  institution: { id: 'inst-1' },
  person: personId ? { id: personId } : null,
  capabilities: new Map(caps),
});

it('la persona misma pasa', async () => {
  mockContext.mockResolvedValue(ctx('per-1'));
  await expect(documentActor('per-1')).resolves.toEqual({
    institutionId: 'inst-1',
    actorId: 'per-1',
  });
});

it('otra persona sin people.manage no; con people.manage sí', async () => {
  mockContext.mockResolvedValue(ctx('per-2'));
  await expect(documentActor('per-1')).rejects.toThrow('people.manage');
  mockContext.mockResolvedValue(ctx('staff-1', [['people.manage', [{ institution: true }]]]));
  await expect(documentActor('per-1')).resolves.toEqual({
    institutionId: 'inst-1',
    actorId: 'staff-1',
  });
});

it('sin sesión, UNAUTHENTICATED', async () => {
  mockContext.mockResolvedValue(ctx(null));
  await expect(documentActor('per-1')).rejects.toThrow('Authentication required');
});

describe('el acudiente (15/12)', () => {
  const guardian = ctx('guar-1', [['progress.read.ward', [{ enrollmentId: 'e-1' }]]]);

  it('los ve si la persona es de una matrícula que mira', async () => {
    mockContext.mockResolvedValue(guardian);
    mockCount.mockResolvedValue(1);
    await expect(documentActor('per-1', { read: true })).resolves.toEqual({
      institutionId: 'inst-1',
      actorId: 'guar-1',
    });
    expect(mockCount).toHaveBeenCalledWith({
      where: { id: { in: ['e-1'] }, studentId: 'per-1' },
    });
  });

  it('no los ve de otra persona', async () => {
    mockContext.mockResolvedValue(guardian);
    mockCount.mockResolvedValue(0);
    await expect(documentActor('per-9', { read: true })).rejects.toThrow('people.manage');
  });

  it('no sube ni borra: el área de familia es de solo lectura', async () => {
    mockContext.mockResolvedValue(guardian);
    mockCount.mockClear().mockResolvedValue(1);
    await expect(documentActor('per-1')).rejects.toThrow('people.manage');
    expect(mockCount).not.toHaveBeenCalled();
  });
});
