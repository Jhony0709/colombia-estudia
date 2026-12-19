/** @jest-environment node */
/** Respuestas rápidas del equipo (14/12). SSOT: features/messaging/server/saved-replies.service.ts. */

const db = {
  savedReply: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    deleteMany: jest.fn(),
  },
  auditLog: { create: jest.fn() },
};

jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({ createTenantClient: jest.fn(() => db) }));
jest.mock('@/lib/db/errors', () => ({
  isUniqueViolation: (err: unknown) => (err as { unique?: boolean })?.unique === true,
}));

import {
  createSavedReply,
  deleteSavedReply,
  updateSavedReply,
} from '@/features/messaging/server/saved-replies.service';
import { savedReplySchema } from '@/features/messaging/saved-reply-input';

const INPUT = { shortcut: 'horario', title: 'Horario', body: 'Atendemos de 8 a 6.', buttons: [] };
const BASE = { institutionId: 'inst-1', actorId: 'staff-1' };

beforeEach(() => jest.clearAllMocks());

it('el atajo se guarda sin barra y en minúsculas; con espacios no vale', () => {
  expect(savedReplySchema.parse({ ...INPUT, shortcut: ' /Horario ' }).shortcut).toBe('horario');
  expect(savedReplySchema.safeParse({ ...INPUT, shortcut: 'mi horario' }).success).toBe(false);
  expect(savedReplySchema.safeParse({ ...INPUT, shortcut: 'h' }).success).toBe(false);
});

it('los botones (19/12): opcionales, hasta 3, sin vacíos ni repetidos', () => {
  const { buttons: _none, ...plain } = INPUT;
  expect(savedReplySchema.parse(plain).buttons).toEqual([]);
  expect(savedReplySchema.parse({ ...INPUT, buttons: [' Sí ', 'No'] }).buttons).toEqual([
    'Sí',
    'No',
  ]);
  expect(savedReplySchema.safeParse({ ...INPUT, buttons: ['Sí', 'sí'] }).success).toBe(false);
  expect(savedReplySchema.safeParse({ ...INPUT, buttons: ['Sí', ' '] }).success).toBe(false);
  expect(savedReplySchema.safeParse({ ...INPUT, buttons: ['a', 'b', 'c', 'd'] }).success).toBe(
    false
  );
  expect(savedReplySchema.safeParse({ ...INPUT, buttons: ['x'.repeat(21)] }).success).toBe(false);
});

it('crea con quien la escribió y lo audita', async () => {
  db.savedReply.create.mockResolvedValue({ id: 'r1', ...INPUT });
  await expect(createSavedReply({ ...BASE, input: INPUT })).resolves.toEqual({
    id: 'r1',
    ...INPUT,
  });
  expect(db.savedReply.create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: { institutionId: 'inst-1', ...INPUT, createdById: 'staff-1' },
    })
  );
  expect(db.auditLog.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ entity: 'saved_reply', entityId: 'r1', action: 'created' }),
  });
});

it('un atajo repetido es CONFLICT, al crear y al editar', async () => {
  db.savedReply.create.mockRejectedValue({ unique: true });
  await expect(createSavedReply({ ...BASE, input: INPUT })).rejects.toThrow('Ese atajo ya existe');
  db.savedReply.findFirst.mockResolvedValue({ id: 'r2' });
  db.savedReply.update.mockRejectedValue({ unique: true });
  await expect(updateSavedReply({ ...BASE, replyId: 'r2', input: INPUT })).rejects.toThrow(
    'Ese atajo ya existe'
  );
});

it('editar o borrar una de otra institución es 404', async () => {
  db.savedReply.findFirst.mockResolvedValue(null);
  await expect(updateSavedReply({ ...BASE, replyId: 'x', input: INPUT })).rejects.toThrow(
    'Not found'
  );
  db.savedReply.deleteMany.mockResolvedValue({ count: 0 });
  await expect(deleteSavedReply({ ...BASE, replyId: 'x' })).rejects.toThrow('Not found');
  expect(db.auditLog.create).not.toHaveBeenCalled();
});
