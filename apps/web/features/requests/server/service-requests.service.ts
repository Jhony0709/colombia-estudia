import 'server-only';
/**
 * Trámites con pago (14/12, Jhonny): certificado de estudios y derechos de grado, con código de
 * seguimiento `SOL-0001`. Se cobran con una cuota del plan de la matrícula, así el link de Bold,
 * el pago a mano, la anulación y los exportes son los de cartera. Sin pagar a los 15 días se
 * cancelan solos y su cuota se anula: un trámite nunca queda como cuota vencida.
 * SSOT: reference/04-business-logic/acceso-y-cartera.md §3, «Trámites con pago».
 */
import { bogotaDate } from '@colombia-estudia/domain';
import { createTenantClient } from '@/lib/db/tenant';
import { isUniqueViolation } from '@/lib/db/errors';
import { APIError } from '@/lib/core/errors';
import { DEFAULT_FACTS } from '@/features/messaging/facts';
import { linkFor, pendingOf, returnUrl } from '@/features/billing/server/account.service';
import {
  notify,
  notifyMany,
  staffPersonIds,
} from '@/features/notifications/server/notifications.service';
import { SERVICE_KIND_LABEL } from './service-request-sync.service';

type ServiceKind = 'STUDY_CERTIFICATE' | 'GRADUATION';
type ServiceStatus = 'AWAITING_PAYMENT' | 'PAID' | 'DELIVERED' | 'CANCELLED';

/** Lo que cuesta cada trámite; los valores son los que dice el bot (`facts.ts`). */
export const SERVICE_PRICES: Record<ServiceKind, number> = {
  STUDY_CERTIFICATE: DEFAULT_FACTS.certificatePrice,
  GRADUATION: DEFAULT_FACTS.graduationFee,
};

/** Días que un trámite espera el pago antes de cancelarse. */
const PAYMENT_WINDOW_DAYS = 15;
const DAY_MS = 86_400_000;

type ServiceDetails = {
  documentPlace?: string;
  reason?: string;
};

interface ServiceRequestView {
  id: string;
  code: string;
  kind: ServiceKind;
  status: ServiceStatus;
  amount: number;
  details: ServiceDetails;
  /** Hay cuota: se paga en línea; sin ella, el pago lo gestiona el equipo. */
  payable: boolean;
  /** Lo que falta por pagar de su cuota. */
  pending: number;
  expiresAt: string | null;
  createdAt: string;
  paidAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

const VIEW_SELECT = {
  id: true,
  code: true,
  kind: true,
  status: true,
  amount: true,
  details: true,
  expiresAt: true,
  createdAt: true,
  paidAt: true,
  deliveredAt: true,
  cancelledAt: true,
  cancelReason: true,
  installment: {
    select: {
      amount: true,
      status: true,
      payments: { select: { amount: true, confirmedAt: true, voidedAt: true } },
    },
  },
} as const;

type ViewRow = {
  id: string;
  code: string;
  kind: ServiceKind;
  status: ServiceStatus;
  amount: { toNumber(): number };
  details: unknown;
  expiresAt: Date | null;
  createdAt: Date;
  paidAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  installment: (Parameters<typeof pendingOf>[0] & { status: string }) | null;
};

const iso = (d: Date | null) => (d ? d.toISOString() : null);

function toView(row: ViewRow): ServiceRequestView {
  const details = (row.details ?? {}) as ServiceDetails;
  return {
    id: row.id,
    code: row.code,
    kind: row.kind,
    status: row.status,
    amount: row.amount.toNumber(),
    details: { documentPlace: details.documentPlace, reason: details.reason },
    payable: row.installment !== null,
    pending: row.installment && row.installment.status !== 'VOID' ? pendingOf(row.installment) : 0,
    expiresAt: iso(row.expiresAt),
    createdAt: row.createdAt.toISOString(),
    paidAt: iso(row.paidAt),
    deliveredAt: iso(row.deliveredAt),
    cancelledAt: iso(row.cancelledAt),
    cancelReason: row.cancelReason,
  };
}

/**
 * La matrícula de la que cuelga el trámite: el grado, la última terminada de un bachillerato; el
 * certificado, la activa más reciente de un programa de pago o, sin ella, la última. Nunca una
 * vista de estudiante ni la introducción gratuita.
 */
async function enrollmentFor(institutionId: string, personId: string, kind: ServiceKind) {
  const db = createTenantClient(institutionId);
  const select = {
    id: true,
    status: true,
    isMinorAtEnrollment: true,
    paymentPlan: { select: { id: true, payerType: true, partnerId: true } },
  } as const;
  if (kind === 'GRADUATION') {
    return db.enrollment.findFirst({
      where: {
        studentId: personId,
        isPreview: false,
        status: 'COMPLETED',
        cohort: { program: { kind: 'BACHILLERATO' } },
      },
      orderBy: [{ completedAt: 'desc' }, { enrolledAt: 'desc' }],
      select,
    });
  }
  const rows = await db.enrollment.findMany({
    where: { studentId: personId, isPreview: false, cohort: { program: { pricing: 'PAID' } } },
    orderBy: { enrolledAt: 'desc' },
    take: 10,
    select,
  });
  return rows.find((e) => e.status === 'ACTIVE') ?? rows[0] ?? null;
}

/** Qué puede pedir: el certificado, con una matrícula de pago; el grado, con el bachillerato terminado. */
export async function serviceEligibility({
  institutionId,
  personId,
}: {
  institutionId: string;
  personId: string;
}): Promise<Record<ServiceKind, boolean>> {
  const [study, graduation] = await Promise.all([
    enrollmentFor(institutionId, personId, 'STUDY_CERTIFICATE'),
    enrollmentFor(institutionId, personId, 'GRADUATION'),
  ]);
  return { STUDY_CERTIFICATE: study !== null, GRADUATION: graduation !== null };
}

/**
 * Crea el trámite con su cuota. Si ya hay uno abierto del mismo tipo, devuelve ese (pedir dos
 * veces no cobra dos veces). Un menor o un plan de aliado: sin cuota, el pago lo ve el equipo.
 */
export async function createServiceRequest({
  institutionId,
  actorId,
  personId,
  kind,
  details = {},
  now = new Date(),
}: {
  institutionId: string;
  /** Quien lo pide: la persona o alguien del equipo. */
  actorId: string;
  personId: string;
  kind: ServiceKind;
  details?: ServiceDetails;
  now?: Date;
}): Promise<ServiceRequestView & { created: boolean }> {
  const db = createTenantClient(institutionId);
  const open = () =>
    db.serviceRequest.findFirst({
      where: { personId, kind, status: { in: ['AWAITING_PAYMENT', 'PAID'] } },
      select: VIEW_SELECT,
    });
  const existing = await open();
  if (existing) return { ...toView(existing as ViewRow), created: false };

  const person = await db.person.findFirst({
    where: { id: personId, anonymizedAt: null },
    select: { id: true, givenName: true, familyName: true },
  });
  if (!person) throw new APIError('Not found', 'NOT_FOUND');
  const enrollment = await enrollmentFor(institutionId, personId, kind);
  if (!enrollment) {
    throw new APIError(
      kind === 'GRADUATION'
        ? 'El grado se pide al terminar el bachillerato'
        : 'Para pedir el certificado hace falta una matrícula en un programa',
      'CONFLICT'
    );
  }

  const amount = SERVICE_PRICES[kind];
  const plan = enrollment.paymentPlan;
  const managed =
    enrollment.isMinorAtEnrollment ||
    (plan !== null && (plan.payerType !== 'PERSON' || plan.partnerId !== null));
  const expiresAt = managed ? null : new Date(now.getTime() + PAYMENT_WINDOW_DAYS * DAY_MS);
  const clean: ServiceDetails = {
    ...(details.documentPlace ? { documentPlace: details.documentPlace } : {}),
    ...(details.reason ? { reason: details.reason } : {}),
  };

  let row: ViewRow;
  try {
    row = (await db.$transaction(async (tx) => {
      let installmentId: string | null = null;
      if (!managed) {
        let planId = plan?.id ?? null;
        let position = 1;
        if (planId) {
          // Sube el total primero: el candado de la fila deja pasar de a una cuota por plan.
          await tx.paymentPlan.update({
            where: { id: planId },
            data: { totalAmount: { increment: amount } },
          });
          const last = await tx.installment.findFirst({
            where: { paymentPlanId: planId },
            orderBy: { position: 'desc' },
            select: { position: true },
          });
          position = (last?.position ?? 0) + 1;
        } else {
          const created = await tx.paymentPlan.create({
            data: {
              institutionId,
              enrollmentId: enrollment.id,
              payerType: 'PERSON',
              payerPersonId: personId,
              totalAmount: amount,
            },
            select: { id: true },
          });
          planId = created.id;
        }
        const installment = await tx.installment.create({
          data: {
            institutionId,
            paymentPlanId: planId,
            position,
            amount,
            // Vence el día que se cancela: antes no cuenta como cuota vencida.
            dueOn: new Date(`${bogotaDate(expiresAt!)}T00:00:00.000Z`),
            status: 'OPEN',
          },
          select: { id: true },
        });
        installmentId = installment.id;
      }
      const created = await tx.serviceRequest.create({
        data: {
          institutionId,
          personId,
          enrollmentId: enrollment.id,
          kind,
          amount,
          details: clean,
          installmentId,
          requestedById: actorId,
          expiresAt,
          createdAt: now,
        },
        select: VIEW_SELECT,
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          entity: 'service_request',
          entityId: created.id,
          action: 'created',
          after: { kind, amount, code: created.code, installmentId, managed },
          occurredAt: now,
        },
      });
      return created;
    })) as ViewRow;
  } catch (err) {
    // Dos pedidos a la vez: el otro ya la creó.
    if (!isUniqueViolation(err)) throw err;
    const again = await open();
    if (!again) throw err;
    return { ...toView(again as ViewRow), created: false };
  }

  const staff = await staffPersonIds(institutionId, ['OPERATIONS', 'ADMIN']);
  await notifyMany(institutionId, staff, {
    type: 'service_request_created',
    title: `Nuevo trámite: ${row.code}`,
    body: `${person.givenName} ${person.familyName} pidió ${SERVICE_KIND_LABEL[kind]}${
      managed ? ' (el pago lo gestiona el equipo)' : ''
    }.`,
    href: '/solicitudes?seccion=tramites',
    dedupeKey: `service_request_created:${row.id}`,
  });
  return { ...toView(row), created: true };
}

/** El link de Bold de un trámite propio que espera el pago. */
export async function payServiceRequest({
  institutionId,
  personId,
  requestId,
  delivery,
  email,
  origin,
  now = new Date(),
}: {
  institutionId: string;
  personId: string;
  requestId: string;
  delivery: 'redirect' | 'email' | 'chat';
  email: string | null;
  origin: string;
  now?: Date;
}): Promise<{ url: string; reference: string; amount: number }> {
  const db = createTenantClient(institutionId);
  const row = await db.serviceRequest.findFirst({
    where: { id: requestId, personId },
    select: {
      status: true,
      installment: {
        select: {
          id: true,
          position: true,
          status: true,
          amount: true,
          payments: { select: { amount: true, confirmedAt: true, voidedAt: true } },
        },
      },
    },
  });
  if (!row) throw new APIError('Not found', 'NOT_FOUND');
  if (row.status !== 'AWAITING_PAYMENT' || !row.installment) {
    throw new APIError('Este trámite no tiene un pago en línea pendiente', 'CONFLICT');
  }
  const pending = row.installment.status === 'VOID' ? 0 : pendingOf(row.installment);
  if (pending <= 0) throw new APIError('Este trámite ya está cubierto', 'CONFLICT');
  if (delivery === 'email' && !email) {
    throw new APIError('No hay un correo registrado para enviar el link', 'CONFLICT');
  }
  const link = await linkFor({
    institutionId,
    installment: { id: row.installment.id, position: row.installment.position },
    pending,
    delivery,
    callbackUrl: returnUrl(origin, '/aprender/certificados'),
    payerEmail: email,
    now,
  });
  return { ...link, amount: pending };
}

async function staffRow(institutionId: string, id: string) {
  const db = createTenantClient(institutionId);
  const row = await db.serviceRequest.findFirst({
    where: { id },
    select: {
      id: true,
      code: true,
      kind: true,
      status: true,
      personId: true,
      installmentId: true,
      amount: true,
      installment: {
        select: {
          id: true,
          amount: true,
          status: true,
          paymentPlanId: true,
          payments: { where: { voidedAt: null }, select: { id: true }, take: 1 },
          paymentLinks: {
            where: { status: 'ACTIVE' },
            select: { expiresAt: true },
            orderBy: { expiresAt: 'desc' },
            take: 1,
          },
        },
      },
    },
  });
  if (!row) throw new APIError('Not found', 'NOT_FOUND');
  return row;
}

type StaffRow = Awaited<ReturnType<typeof staffRow>>;

/** Anula la cuota del trámite si se puede: sin pagos ni un link de Bold todavía vivo. */
function blockedVoid(row: StaffRow, now: Date): string | null {
  const i = row.installment;
  if (!i || i.status === 'VOID') return null;
  if (i.payments.length > 0) return 'Tiene pagos registrados: anúlalos primero en cartera';
  if (i.paymentLinks[0] && i.paymentLinks[0].expiresAt > now) {
    return 'Tiene un link de pago vigente: espera a que venza (24 horas)';
  }
  return null;
}

/** Sin cuota (menor o aliado): el equipo registra que ya se pagó. */
export async function markServiceRequestPaid({
  institutionId,
  actorId,
  requestId,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  requestId: string;
  now?: Date;
}): Promise<{ status: 'PAID' }> {
  const row = await staffRow(institutionId, requestId);
  if (row.installmentId) {
    throw new APIError(
      'Este trámite se paga con su cuota: registra el pago en cartera',
      'CONFLICT'
    );
  }
  const db = createTenantClient(institutionId);
  await db.$transaction(async (tx) => {
    const moved = await tx.serviceRequest.updateMany({
      where: { id: row.id, status: 'AWAITING_PAYMENT' },
      data: { status: 'PAID', paidAt: now },
    });
    if (moved.count === 0) throw new APIError('Este trámite no espera el pago', 'CONFLICT');
    await tx.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'service_request',
        entityId: row.id,
        action: 'marked_paid',
        after: { code: row.code },
        occurredAt: now,
      },
    });
  });
  return { status: 'PAID' };
}

/** El equipo lo entregó: certificado enviado o grado programado. */
export async function deliverServiceRequest({
  institutionId,
  actorId,
  requestId,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  requestId: string;
  now?: Date;
}): Promise<{ status: 'DELIVERED' }> {
  const row = await staffRow(institutionId, requestId);
  const db = createTenantClient(institutionId);
  await db.$transaction(async (tx) => {
    const moved = await tx.serviceRequest.updateMany({
      where: { id: row.id, status: 'PAID' },
      data: { status: 'DELIVERED', deliveredAt: now, deliveredById: actorId },
    });
    if (moved.count === 0) throw new APIError('Solo se entrega un trámite pagado', 'CONFLICT');
    await tx.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'service_request',
        entityId: row.id,
        action: 'delivered',
        after: { code: row.code },
        occurredAt: now,
      },
    });
  });
  await notify(institutionId, {
    personId: row.personId,
    type: 'service_request_delivered',
    title: 'Tu trámite está listo',
    body: `La solicitud ${row.code} (${SERVICE_KIND_LABEL[row.kind]}) quedó lista. Revisa tu correo.`,
    href: '/aprender/certificados',
    dedupeKey: `service_request_delivered:${row.id}`,
  });
  return { status: 'DELIVERED' };
}

/** Cancela el trámite y anula su cuota. Uno pagado con su cuota no se cancela aquí. */
export async function cancelServiceRequest({
  institutionId,
  actorId,
  requestId,
  reason,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string | null;
  requestId: string;
  reason: string;
  now?: Date;
}): Promise<{ status: 'CANCELLED' }> {
  const row = await staffRow(institutionId, requestId);
  if (row.status !== 'AWAITING_PAYMENT' && !(row.status === 'PAID' && !row.installmentId)) {
    throw new APIError('Este trámite ya no se puede cancelar', 'CONFLICT');
  }
  const blocked = blockedVoid(row, now);
  if (blocked) throw new APIError(blocked, 'CONFLICT');
  await cancelRow(institutionId, row, { actorId, reason, now });
  return { status: 'CANCELLED' };
}

async function cancelRow(
  institutionId: string,
  row: StaffRow,
  { actorId, reason, now }: { actorId: string | null; reason: string; now: Date }
): Promise<boolean> {
  const db = createTenantClient(institutionId);
  const done = await db.$transaction(async (tx) => {
    const moved = await tx.serviceRequest.updateMany({
      where: { id: row.id, status: row.status },
      data: { status: 'CANCELLED', cancelledAt: now, cancelReason: reason },
    });
    if (moved.count === 0) return false;
    const i = row.installment;
    if (i && i.status !== 'VOID') {
      const voided = await tx.installment.updateMany({
        where: { id: i.id, status: 'OPEN' },
        data: { status: 'VOID' },
      });
      if (voided.count > 0) {
        await tx.paymentPlan.update({
          where: { id: i.paymentPlanId },
          data: { totalAmount: { decrement: i.amount } },
        });
      }
    }
    await tx.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'service_request',
        entityId: row.id,
        action: 'cancelled',
        after: { code: row.code, reason },
        occurredAt: now,
      },
    });
    return true;
  });
  if (done) {
    await notify(institutionId, {
      personId: row.personId,
      type: 'service_request_cancelled',
      title: 'Se canceló tu trámite',
      body: `La solicitud ${row.code} (${SERVICE_KIND_LABEL[row.kind]}) se canceló: ${reason}. Si todavía la necesitas, pídela otra vez.`,
      href: '/aprender/certificados',
      dedupeKey: `service_request_cancelled:${row.id}`,
    });
  }
  return done;
}

const EXPIRED_REASON = `no se pagó en ${PAYMENT_WINDOW_DAYS} días`;

/** Job diario: cancela los trámites sin pagar pasado su plazo. Devuelve cuántos. */
export async function expireServiceRequests({
  institutionId,
  now = new Date(),
}: {
  institutionId: string;
  now?: Date;
}): Promise<number> {
  const db = createTenantClient(institutionId);
  const due = await db.serviceRequest.findMany({
    where: { status: 'AWAITING_PAYMENT', expiresAt: { lte: now } },
    select: { id: true },
    take: 200,
  });
  let cancelled = 0;
  for (const { id } of due) {
    const row = await staffRow(institutionId, id);
    // Con un pago a medias o un link vivo, se mira mañana otra vez.
    if (blockedVoid(row, now)) continue;
    if (await cancelRow(institutionId, row, { actorId: null, reason: EXPIRED_REASON, now })) {
      cancelled += 1;
    }
  }
  return cancelled;
}

/** Los trámites de la persona, el más reciente primero. */
export async function listMyServiceRequests({
  institutionId,
  personId,
}: {
  institutionId: string;
  personId: string;
}): Promise<ServiceRequestView[]> {
  const db = createTenantClient(institutionId);
  const rows = await db.serviceRequest.findMany({
    where: { personId },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: VIEW_SELECT,
  });
  return rows.map((r) => toView(r as ViewRow));
}

export interface StaffServiceRow extends ServiceRequestView {
  person: { code: string; name: string };
  enrollmentId: string;
}

/** Para `/solicitudes`: abiertos (esperan pago o entrega) o cerrados. */
export async function listServiceRequests({
  institutionId,
  open,
}: {
  institutionId: string;
  open: boolean;
}): Promise<StaffServiceRow[]> {
  const db = createTenantClient(institutionId);
  const rows = await db.serviceRequest.findMany({
    where: {
      status: open ? { in: ['AWAITING_PAYMENT', 'PAID'] } : { in: ['DELIVERED', 'CANCELLED'] },
    },
    orderBy: { createdAt: open ? 'asc' : 'desc' },
    take: 200,
    select: {
      ...VIEW_SELECT,
      enrollmentId: true,
      person: { select: { code: true, givenName: true, familyName: true } },
    },
  });
  return rows.map((r) => ({
    ...toView(r as ViewRow),
    person: { code: r.person.code, name: `${r.person.givenName} ${r.person.familyName}` },
    enrollmentId: r.enrollmentId,
  }));
}

export async function countOpenServiceRequests(institutionId: string): Promise<number> {
  const db = createTenantClient(institutionId);
  return db.serviceRequest.count({ where: { status: 'PAID' } });
}
