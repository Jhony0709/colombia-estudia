import 'server-only';
/**
 * El estado de un trámite sigue a su cuota (14/12): pagada, PAID; si un pago se anula y la cuota
 * deja de estar pagada, vuelve a esperar el pago. Lo llaman `confirmPayment` y `voidPayment`.
 * Aparte del servicio de trámites para que cartera no dependa de él (ese sí usa cartera).
 * SSOT: reference/04-business-logic/acceso-y-cartera.md §3, «Trámites con pago».
 */
import { createTenantClient } from '@/lib/db/tenant';
import {
  notify,
  notifyMany,
  staffPersonIds,
} from '@/features/notifications/server/notifications.service';

export const SERVICE_KIND_LABEL = {
  STUDY_CERTIFICATE: 'certificado de estudios',
  GRADUATION: 'derechos de grado',
} as const;

/** Ajusta el trámite de esa cuota, si lo hay. Idempotente; devuelve el estado nuevo o `null`. */
export async function syncServiceRequest({
  institutionId,
  installmentId,
  now = new Date(),
}: {
  institutionId: string;
  installmentId: string;
  now?: Date;
}): Promise<'PAID' | 'AWAITING_PAYMENT' | null> {
  const db = createTenantClient(institutionId);
  const request = await db.serviceRequest.findFirst({
    where: { installmentId, status: { in: ['AWAITING_PAYMENT', 'PAID'] } },
    select: {
      id: true,
      code: true,
      kind: true,
      status: true,
      personId: true,
      person: { select: { givenName: true, familyName: true } },
      installment: { select: { status: true } },
    },
  });
  if (!request?.installment) return null;
  const paid = request.installment.status === 'PAID';

  if (paid && request.status === 'AWAITING_PAYMENT') {
    const moved = await db.serviceRequest.updateMany({
      where: { id: request.id, status: 'AWAITING_PAYMENT' },
      data: { status: 'PAID', paidAt: now },
    });
    if (moved.count === 0) return null;
    const what = SERVICE_KIND_LABEL[request.kind];
    await notify(institutionId, {
      personId: request.personId,
      type: 'service_request_paid',
      title: 'Recibimos el pago de tu trámite',
      body: `Tu solicitud ${request.code} (${what}) ya está pagada. El equipo la gestiona y te avisa cuando esté lista.`,
      href: '/aprender/certificados',
      dedupeKey: `service_request_paid:${request.id}`,
    });
    const staff = await staffPersonIds(institutionId, ['OPERATIONS', 'ADMIN']);
    await notifyMany(institutionId, staff, {
      type: 'service_request_paid',
      title: `Trámite pagado: ${request.code}`,
      body: `${request.person.givenName} ${request.person.familyName} pagó su ${what}.`,
      href: '/solicitudes?seccion=tramites',
      dedupeKey: `service_request_paid:${request.id}`,
    });
    return 'PAID';
  }

  if (!paid && request.status === 'PAID') {
    const moved = await db.serviceRequest.updateMany({
      where: { id: request.id, status: 'PAID' },
      data: { status: 'AWAITING_PAYMENT', paidAt: null },
    });
    return moved.count > 0 ? 'AWAITING_PAYMENT' : null;
  }
  return null;
}
