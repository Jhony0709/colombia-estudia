import 'server-only';

/**
 * Mientras una conversación espera tutor: desde el 14/12 (Cristian) no se le escribe nada
 * automático, ni el recordatorio de los 10 minutos ni la propuesta de escribir por correo. Solo
 * se cierran, como «sin atender», las que pasaron las 24 h de WhatsApp sin que nadie las tomara.
 * Lo corre `/api/jobs/waiting-chats` cada minuto.
 */

import { prisma } from '@/lib/db/tenant';
import { SERVICE_WINDOW_MS } from '@/lib/whatsapp/cloud-api';

export interface WaitingReport {
  /** Cerradas sin atender: pasaron las 24 h de WhatsApp y ya no se les puede escribir. */
  closed: number;
}

export async function closeStaleWaiting(now: Date = new Date()): Promise<WaitingReport> {
  // Se cierran con `waitingSince` puesto: así la bandeja las muestra como «sin atender».
  const stale = new Date(now.getTime() - SERVICE_WINDOW_MS);
  const closed = await prisma.conversation.updateMany({
    where: {
      status: 'WAITING',
      OR: [{ lastInboundAt: { lt: stale } }, { lastInboundAt: null, waitingSince: { lt: stale } }],
    },
    data: { status: 'CLOSED' },
  });
  return { closed: closed.count };
}
