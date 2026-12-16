import 'server-only';

/**
 * Pagar el siguiente componente al pedirlo (1/12): la cuota que lo abre y su link de Bold.
 * SSOT: reference/04-business-logic/acceso-y-cartera.md §3, «Pagar el componente al pedirlo».
 *
 * Al quedar pagada, `openPaidStages` habilita el componente y cierra la solicitud `UNLOCK`.
 */

import { bogotaDate } from '@colombia-estudia/domain';
import { createTenantClient } from '@/lib/db/tenant';
import { isUniqueViolation } from '@/lib/db/errors';
import { APIError } from '@/lib/core/errors';
import { isBoldConfigured } from '@/lib/billing/bold';
import { currentPriceFor } from './prices.service';
import { linkFor, pendingOf, returnUrl } from './account.service';

type Charge =
  | { kind: 'existing'; installmentId: string; position: number; amount: number }
  | {
      kind: 'new';
      amount: number;
      priceId: string;
      planId: string | null;
      studentId: string;
    };

interface Target {
  institutionId: string;
  enrollmentId: string;
  moduleId: string;
  now: Date;
}

/** Qué se cobraría por ese componente, o `null` si no aplica (§3: adulto, precio por componente…). */
async function chargeFor({
  institutionId,
  enrollmentId,
  moduleId,
  now,
}: Target): Promise<Charge | null> {
  if (!isBoldConfigured()) return null;
  const db = createTenantClient(institutionId);
  const enrollment = await db.enrollment.findFirst({
    where: { id: enrollmentId, isPreview: false },
    select: {
      studentId: true,
      isMinorAtEnrollment: true,
      cohort: { select: { programId: true } },
      modules: { where: { moduleId }, select: { id: true } },
      paymentPlan: {
        select: {
          id: true,
          payerType: true,
          partnerId: true,
          price: { select: { period: true } },
          installments: {
            where: { status: { not: 'VOID' }, unlockModuleIds: { has: moduleId } },
            orderBy: { position: 'asc' },
            take: 1,
            select: {
              id: true,
              position: true,
              status: true,
              amount: true,
              payments: { select: { amount: true, confirmedAt: true, voidedAt: true } },
            },
          },
        },
      },
    },
  });
  if (!enrollment || enrollment.isMinorAtEnrollment || enrollment.modules.length > 0) return null;
  const plan = enrollment.paymentPlan;
  if (plan && (plan.payerType !== 'PERSON' || plan.partnerId)) return null;

  const stage = plan?.installments[0];
  if (stage) {
    const amount = stage.status === 'PAID' ? 0 : pendingOf(stage);
    return amount > 0
      ? { kind: 'existing', installmentId: stage.id, position: stage.position, amount }
      : null;
  }
  // Un plan que ya cubre el programa no se cobra dos veces: solo planes por componente.
  if (plan && plan.price?.period !== 'PER_MODULE') return null;

  const component = await db.module.findFirst({
    where: { id: moduleId, programId: enrollment.cohort.programId, archivedAt: null },
    select: { grade: true },
  });
  if (!component) return null;
  const price = await currentPriceFor({
    institutionId,
    programId: enrollment.cohort.programId,
    grade: component.grade,
    on: now,
  });
  if (!price || price.period !== 'PER_MODULE' || price.amount <= 0) return null;
  return {
    kind: 'new',
    amount: price.amount,
    priceId: price.id,
    planId: plan?.id ?? null,
    studentId: enrollment.studentId,
  };
}

/** Lo que costaría pagar ese componente en línea, para ofrecerlo; `null` si no se ofrece. */
export async function componentOffer({
  institutionId,
  enrollmentId,
  moduleId,
  now = new Date(),
}: Omit<Target, 'now'> & { now?: Date }): Promise<{ amount: number } | null> {
  const charge = await chargeFor({ institutionId, enrollmentId, moduleId, now });
  return charge ? { amount: charge.amount } : null;
}

/** Otro ya creó la cuota (o el plan) en paralelo: se vuelve a leer y se usa esa. */
class ChargeTaken extends Error {}

/** La cuota nueva del componente: en el plan, o en un plan nuevo de esa sola cuota. Audita. */
async function addCharge(
  { institutionId, enrollmentId, moduleId, now }: Target,
  actorId: string,
  charge: Extract<Charge, { kind: 'new' }>
): Promise<{ installmentId: string; position: number }> {
  const db = createTenantClient(institutionId);
  const dueOn = new Date(`${bogotaDate(now)}T00:00:00.000Z`);
  return db.$transaction(async (tx) => {
    let planId = charge.planId;
    let position = 1;
    if (planId) {
      // Sube el total primero: el candado de la fila deja pasar de a una cuota por plan.
      await tx.paymentPlan.update({
        where: { id: planId },
        data: { totalAmount: { increment: charge.amount } },
      });
      const taken = await tx.installment.findFirst({
        where: {
          paymentPlanId: planId,
          status: { not: 'VOID' },
          unlockModuleIds: { has: moduleId },
        },
        select: { id: true },
      });
      if (taken) throw new ChargeTaken();
      const last = await tx.installment.findFirst({
        where: { paymentPlanId: planId },
        orderBy: { position: 'desc' },
        select: { position: true },
      });
      position = (last?.position ?? 0) + 1;
    } else {
      const plan = await tx.paymentPlan.create({
        data: {
          institutionId,
          enrollmentId,
          payerType: 'PERSON',
          payerPersonId: charge.studentId,
          totalAmount: charge.amount,
          priceId: charge.priceId,
        },
        select: { id: true },
      });
      planId = plan.id;
    }
    const installment = await tx.installment.create({
      data: {
        institutionId,
        paymentPlanId: planId,
        position,
        amount: charge.amount,
        dueOn,
        status: 'OPEN',
        unlockModuleIds: [moduleId],
      },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'payment',
        entityId: installment.id,
        action: 'component_charge',
        after: {
          enrollmentId,
          moduleId,
          amount: charge.amount,
          priceId: charge.priceId,
          planCreated: !charge.planId,
        },
        occurredAt: now,
      },
    });
    return { installmentId: installment.id, position };
  });
}

/**
 * El link de Bold para pagar ese componente: reutiliza la cuota abierta que lo abre o crea una.
 * `CONFLICT` si el componente no se puede cobrar (§3).
 */
export async function componentCheckout({
  institutionId,
  actorId,
  enrollmentId,
  moduleId,
  delivery,
  payerEmail,
  origin,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  enrollmentId: string;
  moduleId: string;
  delivery: 'redirect' | 'email' | 'chat';
  payerEmail: string | null;
  origin: string;
  now?: Date;
}): Promise<{ url: string; reference: string; amount: number; position: number }> {
  const target = { institutionId, enrollmentId, moduleId, now };
  if (delivery === 'email' && !payerEmail) {
    throw new APIError('Esta persona no tiene correo registrado', 'CONFLICT');
  }
  let charge = await chargeFor(target);
  let installment: { installmentId: string; position: number } | null = null;
  if (charge?.kind === 'new') {
    try {
      installment = await addCharge(target, actorId, charge);
    } catch (err) {
      if (!(err instanceof ChargeTaken) && !isUniqueViolation(err)) throw err;
      charge = await chargeFor(target);
      if (charge?.kind === 'new') throw new APIError('Inténtalo de nuevo', 'CONFLICT');
    }
  }
  if (!charge) throw new APIError('Este componente no se puede pagar en línea', 'CONFLICT');
  installment ??= charge.kind === 'existing' ? charge : null;
  if (!installment) throw new APIError('Inténtalo de nuevo', 'CONFLICT');

  const link = await linkFor({
    institutionId,
    installment: { id: installment.installmentId, position: installment.position },
    pending: charge.amount,
    delivery,
    callbackUrl: returnUrl(origin, '/aprender/mi-cuenta'),
    payerEmail,
    now,
  });
  return { ...link, amount: charge.amount, position: installment.position };
}

/** «Link de pago» de una solicitud `UNLOCK` abierta, desde `/solicitudes`. Audita. */
export async function sendRequestPaymentLink({
  institutionId,
  actorId,
  requestId,
  delivery,
  origin,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  requestId: string;
  delivery: 'email' | 'chat';
  origin: string;
  now?: Date;
}): Promise<{ url: string; amount: number; position: number; delivery: 'email' | 'chat' }> {
  const db = createTenantClient(institutionId);
  const row = await db.accessRequest.findFirst({
    where: { id: requestId },
    select: {
      id: true,
      status: true,
      kind: true,
      moduleId: true,
      enrollmentId: true,
      person: { select: { email: true } },
      enrollment: {
        select: { paymentPlan: { select: { payerPerson: { select: { email: true } } } } },
      },
    },
  });
  if (!row) throw new APIError('Not found', 'NOT_FOUND');
  if (row.status !== 'PENDING') throw new APIError('Esta solicitud ya está cerrada', 'CONFLICT');
  if (row.kind !== 'UNLOCK' || !row.enrollmentId) {
    throw new APIError('Solo se cobra el pedido de habilitar un componente', 'CONFLICT');
  }
  const link = await componentCheckout({
    institutionId,
    actorId,
    enrollmentId: row.enrollmentId,
    moduleId: row.moduleId,
    delivery,
    payerEmail: row.enrollment?.paymentPlan?.payerPerson?.email ?? row.person.email,
    origin,
    now,
  });
  await db.auditLog.create({
    data: {
      institutionId,
      actorId,
      entity: 'access_request',
      entityId: row.id,
      action: 'payment_link_sent',
      after: { delivery, reference: link.reference, amount: link.amount },
      occurredAt: now,
    },
  });
  return { url: link.url, amount: link.amount, position: link.position, delivery };
}

/**
 * Al descartar una solicitud `UNLOCK`: anula la cuota que se creó para pagar ese componente, si
 * no tiene pagos ni un link vigente (un link vivo todavía se puede pagar). Devuelve si la anuló.
 */
export async function voidRequestCharge({
  institutionId,
  actorId,
  requestId,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  requestId: string;
  now?: Date;
}): Promise<boolean> {
  const db = createTenantClient(institutionId);
  const row = await db.accessRequest.findFirst({
    where: { id: requestId, kind: 'UNLOCK' },
    select: { moduleId: true, enrollmentId: true },
  });
  if (!row?.enrollmentId) return false;
  const installment = await db.installment.findFirst({
    where: {
      status: 'OPEN',
      unlockModuleIds: { has: row.moduleId },
      paymentPlan: { enrollmentId: row.enrollmentId },
    },
    select: {
      id: true,
      amount: true,
      paymentPlanId: true,
      payments: { select: { id: true }, take: 1 },
      paymentLinks: {
        where: { status: 'ACTIVE', expiresAt: { gt: now } },
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!installment || installment.payments.length > 0 || installment.paymentLinks.length > 0) {
    return false;
  }
  // Solo la que nació de pagar el componente: las cuotas de un plan del equipo no se tocan,
  // tampoco un cobro rápido.
  const created = await db.auditLog.findFirst({
    where: { entity: 'payment', entityId: installment.id, action: 'component_charge' },
    select: { id: true, after: true },
  });
  if (!created || (created.after as { quick?: boolean } | null)?.quick) return false;

  return db.$transaction(async (tx) => {
    const voided = await tx.installment.updateMany({
      where: { id: installment.id, status: 'OPEN' },
      data: { status: 'VOID' },
    });
    if (voided.count === 0) return false;
    await tx.paymentPlan.update({
      where: { id: installment.paymentPlanId },
      data: { totalAmount: { decrement: installment.amount } },
    });
    await tx.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'payment',
        entityId: installment.id,
        action: 'component_charge_voided',
        after: { requestId, amount: installment.amount.toNumber() },
        occurredAt: now,
      },
    });
    return true;
  });
}

export interface QuickStage {
  moduleId: string;
  name: string;
  amount: number;
}

/** Tope de componentes en un solo link. */
const QUICK_MAX = 10;

interface QuickPlan {
  studentId: string;
  planId: string | null;
  stages: Array<QuickStage & { priceId: string }>;
}

/** Los componentes siguientes sin abrir y sin cuota, en orden, con su precio (§3, «Cobro rápido»). */
async function quickPlan({
  institutionId,
  enrollmentId,
  now,
}: Omit<Target, 'moduleId'>): Promise<QuickPlan | null> {
  if (!isBoldConfigured()) return null;
  const db = createTenantClient(institutionId);
  const enrollment = await db.enrollment.findFirst({
    where: { id: enrollmentId, isPreview: false, status: 'ACTIVE' },
    select: {
      studentId: true,
      isMinorAtEnrollment: true,
      startsAtModule: true,
      cohort: { select: { programId: true } },
      modules: { select: { moduleId: true } },
      paymentPlan: {
        select: {
          id: true,
          payerType: true,
          partnerId: true,
          price: { select: { period: true } },
          installments: {
            where: { status: { not: 'VOID' } },
            select: { unlockModuleIds: true },
          },
        },
      },
    },
  });
  if (!enrollment || enrollment.isMinorAtEnrollment) return null;
  const plan = enrollment.paymentPlan;
  if (plan && (plan.payerType !== 'PERSON' || plan.partnerId)) return null;
  if (plan && plan.price?.period !== 'PER_MODULE') return null;

  const taken = new Set([
    ...enrollment.modules.map((m) => m.moduleId),
    ...(plan?.installments.flatMap((i) => i.unlockModuleIds) ?? []),
  ]);
  const components = await db.module.findMany({
    where: {
      programId: enrollment.cohort.programId,
      archivedAt: null,
      position: { gte: enrollment.startsAtModule ?? 0 },
    },
    orderBy: { position: 'asc' },
    select: { id: true, name: true, grade: true },
  });
  const prices = new Map<number | null, Awaited<ReturnType<typeof currentPriceFor>>>();
  const stages: QuickPlan['stages'] = [];
  for (const component of components) {
    if (taken.has(component.id)) continue;
    if (!prices.has(component.grade)) {
      prices.set(
        component.grade,
        await currentPriceFor({
          institutionId,
          programId: enrollment.cohort.programId,
          grade: component.grade,
          on: now,
        })
      );
    }
    const price = prices.get(component.grade);
    // Se cobra en orden: sin precio por componente, hasta aquí.
    if (!price || price.period !== 'PER_MODULE' || price.amount <= 0) break;
    stages.push({
      moduleId: component.id,
      name: component.name,
      amount: price.amount,
      priceId: price.id,
    });
    if (stages.length === QUICK_MAX) break;
  }
  return stages.length > 0
    ? { studentId: enrollment.studentId, planId: plan?.id ?? null, stages }
    : null;
}

/** Lo que el equipo puede cobrar de una vez desde un chat; `null` si no aplica. */
export async function quickChargeOffer({
  institutionId,
  enrollmentId,
  now = new Date(),
}: {
  institutionId: string;
  enrollmentId: string;
  now?: Date;
}): Promise<QuickStage[] | null> {
  const plan = await quickPlan({ institutionId, enrollmentId, now });
  return plan
    ? plan.stages.map(({ moduleId, name, amount }) => ({ moduleId, name, amount }))
    : null;
}

/** La matrícula activa más reciente de la persona que tiene algo que cobrar así, con su oferta. */
export async function quickChargeOfPerson({
  institutionId,
  personId,
  now = new Date(),
}: {
  institutionId: string;
  personId: string;
  now?: Date;
}): Promise<{ enrollmentId: string; stages: QuickStage[] } | null> {
  if (!isBoldConfigured()) return null;
  const db = createTenantClient(institutionId);
  const enrollments = await db.enrollment.findMany({
    where: { studentId: personId, isPreview: false, status: 'ACTIVE' },
    orderBy: { enrolledAt: 'desc' },
    take: 5,
    select: { id: true },
  });
  for (const { id } of enrollments) {
    const stages = await quickChargeOffer({ institutionId, enrollmentId: id, now });
    if (stages) return { enrollmentId: id, stages };
  }
  return null;
}

/** Un solo link por los `count` componentes siguientes: una cuota que los abre todos. Audita. */
export async function quickCheckout({
  institutionId,
  actorId,
  enrollmentId,
  count,
  delivery,
  payerEmail,
  origin,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  enrollmentId: string;
  count: number;
  delivery: 'email' | 'chat';
  payerEmail: string | null;
  origin: string;
  now?: Date;
}): Promise<{
  url: string;
  reference: string;
  amount: number;
  position: number;
  installmentId: string;
  names: string[];
}> {
  if (delivery === 'email' && !payerEmail) {
    throw new APIError('Esta persona no tiene correo registrado', 'CONFLICT');
  }
  const plan = await quickPlan({ institutionId, enrollmentId, now });
  if (!plan || count < 1 || count > plan.stages.length) {
    throw new APIError('Esos componentes no se pueden cobrar en un link', 'CONFLICT');
  }
  const stages = plan.stages.slice(0, count);
  const moduleIds = stages.map((s) => s.moduleId);
  const amount = stages.reduce((sum, s) => sum + s.amount, 0);
  const db = createTenantClient(institutionId);
  const dueOn = new Date(`${bogotaDate(now)}T00:00:00.000Z`);

  let installment: { installmentId: string; position: number };
  try {
    installment = await db.$transaction(async (tx) => {
      let planId = plan.planId;
      let position = 1;
      if (planId) {
        // Sube el total primero: el candado de la fila deja pasar de a una cuota por plan.
        await tx.paymentPlan.update({
          where: { id: planId },
          data: { totalAmount: { increment: amount } },
        });
        const taken = await tx.installment.findFirst({
          where: {
            paymentPlanId: planId,
            status: { not: 'VOID' },
            unlockModuleIds: { hasSome: moduleIds },
          },
          select: { id: true },
        });
        if (taken) throw new ChargeTaken();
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
            enrollmentId,
            payerType: 'PERSON',
            payerPersonId: plan.studentId,
            totalAmount: amount,
            priceId: stages[0]!.priceId,
          },
          select: { id: true },
        });
        planId = created.id;
      }
      const row = await tx.installment.create({
        data: {
          institutionId,
          paymentPlanId: planId,
          position,
          amount,
          dueOn,
          status: 'OPEN',
          unlockModuleIds: moduleIds,
        },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          entity: 'payment',
          entityId: row.id,
          action: 'component_charge',
          after: { enrollmentId, moduleIds, amount, planCreated: !plan.planId, quick: true },
          occurredAt: now,
        },
      });
      return { installmentId: row.id, position };
    });
  } catch (err) {
    // Dos clics a la vez: el otro ya creó la cuota (o el plan).
    if (!(err instanceof ChargeTaken) && !isUniqueViolation(err)) throw err;
    throw new APIError('Ya se generó un cobro para esos componentes: recarga el chat', 'CONFLICT');
  }

  const link = await linkFor({
    institutionId,
    installment: { id: installment.installmentId, position: installment.position },
    pending: amount,
    delivery,
    callbackUrl: returnUrl(origin, '/aprender/mi-cuenta'),
    payerEmail,
    now,
  });
  return { ...link, amount, ...installment, names: stages.map((s) => s.name) };
}
