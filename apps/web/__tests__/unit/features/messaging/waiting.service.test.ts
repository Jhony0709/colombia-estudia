/** @jest-environment node */
/**
 * Mientras espera tutor (14/12, Cristian): no se le escribe nada automático; solo se cierra lo que
 * pasó las 24 h de WhatsApp. SSOT: waiting.service.ts.
 */

const prisma = { conversation: { updateMany: jest.fn() } };

jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({
  get prisma() {
    return prisma;
  },
}));
jest.mock('@/lib/whatsapp/cloud-api', () => ({ SERVICE_WINDOW_MS: 24 * 60 * 60 * 1000 }));

import { closeStaleWaiting } from '@/features/messaging/server/waiting.service';

it('pasadas 24 h sin que nadie la tome, se cierra como sin atender', async () => {
  prisma.conversation.updateMany.mockResolvedValue({ count: 2 });
  const now = new Date('2026-11-15T16:00:00.000Z');
  await expect(closeStaleWaiting(now)).resolves.toEqual({ closed: 2 });
  const stale = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  // Sin tocar `waitingSince`: es lo que la bandeja lee como «sin atender».
  expect(prisma.conversation.updateMany).toHaveBeenCalledWith({
    where: {
      status: 'WAITING',
      OR: [{ lastInboundAt: { lt: stale } }, { lastInboundAt: null, waitingSince: { lt: stale } }],
    },
    data: { status: 'CLOSED' },
  });
});
