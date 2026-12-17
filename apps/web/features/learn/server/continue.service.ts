import 'server-only';

/**
 * «Seguir con mi bachillerato» (17/12, Jhonny): quien terminó la Introducción dice su último grado
 * aprobado; se guarda en su ficha, queda una solicitud de matrícula por el componente que le toca
 * y se le abre WhatsApp con un mensaje que lleva el código de la solicitud. Con ese código el chat
 * se enlaza a su ficha aunque escriba desde otro número (`linkChatByRequestCode`).
 */

import { calculateAgeAt } from '@colombia-estudia/domain';
import { createTenantClient, prisma } from '@/lib/db/tenant';
import { APIError } from '@/lib/core/errors';
import { isBoldConfigured } from '@/lib/billing/bold';
import { openEnrollRequest } from '@/features/requests/server/requests.service';
import { enrollPerson } from '@/features/cohorts/server/enrollments.service';
import { componentCheckout } from '@/features/billing/server/component-charge.service';
import { currentPriceFor } from '@/features/billing/server/prices.service';
import { entryRouteOf, type EntryRoute } from '@/features/people/entry-route';

export interface ContinueRequest {
  /** La solicitud abierta; nula si no hay cohorte de bachillerato abierta o ya está matriculada. */
  requestId: string | null;
  route: EntryRoute;
  givenName: string;
  code: string;
  email: string | null;
}

export async function requestToContinue({
  institutionId,
  personId,
  lastApprovedGrade,
  now = new Date(),
}: {
  institutionId: string;
  personId: string;
  lastApprovedGrade: number;
  now?: Date;
}): Promise<ContinueRequest> {
  const db = createTenantClient(institutionId);
  const person = await db.person.update({
    where: { id: personId },
    data: { lastApprovedGrade },
    select: { givenName: true, familyName: true, code: true, email: true },
  });
  const route = entryRouteOf(lastApprovedGrade);
  const base = { route, givenName: person.givenName, code: person.code, email: person.email };

  const studying = await db.enrollment.findFirst({
    where: {
      studentId: personId,
      status: 'ACTIVE',
      isPreview: false,
      cohort: { program: { kind: 'BACHILLERATO' } },
    },
    select: { id: true },
  });
  // La cohorte abierta más reciente: es la que está recibiendo matrículas.
  const cohort = studying ? null : await openBachillerato(institutionId);
  const modules = cohort?.program.modules ?? [];
  if (!cohort || modules.length === 0) return { ...base, requestId: null };
  const entry = modules.find((m) => m.position === route.fromComponent) ?? modules[0]!;

  // Si cambia su grado, la solicitud abierta cambia de componente: una por persona y cohorte.
  const pending = await db.accessRequest.findFirst({
    where: { personId, kind: 'ENROLL', cohortId: cohort.id, status: 'PENDING' },
    select: { id: true, moduleId: true },
  });
  if (pending) {
    if (pending.moduleId !== entry.id) {
      await db.accessRequest.update({ where: { id: pending.id }, data: { moduleId: entry.id } });
    }
    return { ...base, requestId: pending.id };
  }
  const opened = await openEnrollRequest({
    institutionId,
    personId,
    cohortId: cohort.id,
    moduleId: entry.id,
    courseName: cohort.program.name,
    cohortCode: cohort.code,
    personName: `${person.givenName} ${person.familyName}`.trim(),
    now,
  });
  return { ...base, requestId: opened.id };
}

/** El código de la solicitud (su id, un cuid): `c` y 24 letras o cifras. */
const CODE = /\b(c[a-z0-9]{24})\b/;

/**
 * Un chat sin enlazar que trae el código de una solicitud de matrícula abierta queda enlazado a
 * esa persona. El código solo lo tiene quien lo vio en su sesión, así que no se adivina.
 */
export async function linkChatByRequestCode({
  institutionId,
  conversationId,
  text,
  from,
  at,
}: {
  institutionId: string;
  conversationId: string;
  text: string;
  from: string;
  at: Date;
}): Promise<boolean> {
  const code = CODE.exec(text)?.[1];
  if (!code) return false;
  const db = createTenantClient(institutionId);
  const request = await db.accessRequest.findFirst({
    where: { id: code, kind: 'ENROLL', status: 'PENDING' },
    select: { id: true, personId: true },
  });
  if (!request) return false;
  const linked = await prisma.conversation.updateMany({
    where: { id: conversationId, institutionId, personId: null },
    data: { personId: request.personId },
  });
  await db.accessRequest.update({
    where: { id: request.id },
    data: { whatsappId: from, whatsappAt: at },
  });
  return linked.count > 0;
}

export interface PendingContinue {
  requestId: string;
  cohort: {
    id: string;
    code: string;
    open: boolean;
    progression: 'LINEAR' | 'FREE';
    modules: Array<{ id: string; name: string; position: number; grade: number | null }>;
  };
  /** El componente por el que pidió entrar. */
  module: { position: number; isFirst: boolean };
  /** Correo o documento, para la hoja de matrícula. */
  handle: string | null;
  lastApprovedGrade: number | null;
  components: number;
}

/** La solicitud de matrícula abierta de la persona, para la ficha del chat (17/12). */
export async function pendingContinueOf({
  institutionId,
  personId,
}: {
  institutionId: string;
  personId: string;
}): Promise<PendingContinue | null> {
  const db = createTenantClient(institutionId);
  const row = await db.accessRequest.findFirst({
    where: { personId, kind: 'ENROLL', status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      module: { select: { position: true } },
      person: { select: { email: true, documentNumber: true, lastApprovedGrade: true } },
      cohort: {
        select: {
          id: true,
          code: true,
          status: true,
          progression: true,
          program: {
            select: {
              modules: {
                where: { archivedAt: null },
                orderBy: { position: 'asc' },
                select: { id: true, name: true, position: true, grade: true },
              },
            },
          },
        },
      },
    },
  });
  if (!row) return null;
  const modules = row.cohort.program.modules;
  const position = row.module.position;
  return {
    requestId: row.id,
    cohort: {
      id: row.cohort.id,
      code: row.cohort.code,
      open: row.cohort.status === 'OPEN',
      progression: row.cohort.progression === 'FREE' ? 'FREE' : 'LINEAR',
      modules,
    },
    module: { position, isFirst: position === modules[0]?.position },
    handle: row.person.email ?? row.person.documentNumber,
    lastApprovedGrade: row.person.lastApprovedGrade,
    components: modules.filter((m) => m.position >= position).length,
  };
}

/** Por qué no se ofrece pagar en línea, si no se ofrece: la pantalla lo explica o solo deja el tutor. */
export type PayBlock = 'MINOR' | 'NO_BIRTH_DATE' | 'PREVIOUS' | 'NO_PRICE';

/** El motivo con que se retira la matrícula de un pago que no arrancó: se reactiva al reintentar. */
const UNPAID = 'No se generó el link de pago';

export interface BachilleratoOffer {
  cohortId: string;
  lastApprovedGrade: number | null;
  isMinor: boolean;
  payBlock: PayBlock | null;
  /** Los componentes de su ruta, en orden; vacío sin grado. */
  components: Array<{ id: string; name: string; position: number }>;
  route: EntryRoute | null;
  /** Lo que cuesta el siguiente en línea; nulo si no se cobra así (menor, sin precio o sin Bold). */
  price: number | null;
}

/**
 * Lo que ve en «Tu bachillerato» quien aún no lo cursa (17/12, Jhonny): los componentes de su ruta,
 * bloqueados, con «Pagar» en el siguiente o «Hablar con un tutor». Nulo si ya lo cursa o no hay
 * cohorte abierta.
 */
export async function bachilleratoOfferOf({
  institutionId,
  personId,
  now = new Date(),
}: {
  institutionId: string;
  personId: string;
  now?: Date;
}): Promise<BachilleratoOffer | null> {
  const db = createTenantClient(institutionId);
  const [person, studying, cohort] = await Promise.all([
    db.person.findFirst({
      where: { id: personId },
      select: {
        lastApprovedGrade: true,
        birthDate: true,
        memberships: { where: { revokedAt: null }, select: { role: true } },
      },
    }),
    db.enrollment.findFirst({
      // Quien lo cursa o ya lo terminó no lo vuelve a ver.
      where: {
        studentId: personId,
        status: { in: ['ACTIVE', 'COMPLETED'] },
        isPreview: false,
        cohort: { program: { kind: 'BACHILLERATO' } },
      },
      select: { id: true },
    }),
    openBachillerato(institutionId),
  ]);
  if (!person || studying || !cohort) return null;
  // Solo estudiantes: quien también es del equipo (o abre la vista de estudiante) no se matricula aquí.
  const roles = person.memberships.map((m) => m.role);
  if (!roles.includes('STUDENT') || roles.some((r) => r !== 'STUDENT' && r !== 'GUARDIAN')) {
    return null;
  }
  const isMinor = person.birthDate ? calculateAgeAt(person.birthDate, now) < 18 : false;
  // Retirada por el equipo en esa cohorte: lo decide un tutor, no el botón.
  const previous = await db.enrollment.findFirst({
    where: { studentId: personId, cohortId: cohort.id },
    select: { withdrawReason: true },
  });
  const grade = person.lastApprovedGrade;
  const route = grade === null ? null : entryRouteOf(grade);
  const components = route
    ? cohort.program.modules.filter((m) => m.position >= route.fromComponent)
    : [];
  const blocked: PayBlock | null = !person.birthDate
    ? 'NO_BIRTH_DATE'
    : isMinor
      ? 'MINOR'
      : previous && previous.withdrawReason !== UNPAID
        ? 'PREVIOUS'
        : null;
  const price =
    !blocked && route && isBoldConfigured()
      ? await currentPriceFor({
          institutionId,
          programId: cohort.program.id,
          grade: null,
          on: now,
        })
      : null;
  const amount = price && price.period === 'PER_MODULE' && price.amount > 0 ? price.amount : null;
  return {
    cohortId: cohort.id,
    lastApprovedGrade: grade,
    isMinor,
    payBlock: blocked ?? (amount === null ? 'NO_PRICE' : null),
    components,
    route,
    price: blocked ? null : amount,
  };
}

/** Solo guarda el grado (17/12): con él, «Tu bachillerato» muestra su ruta. */
export async function setLastApprovedGrade({
  institutionId,
  personId,
  lastApprovedGrade,
}: {
  institutionId: string;
  personId: string;
  lastApprovedGrade: number;
}): Promise<void> {
  const db = createTenantClient(institutionId);
  await db.person.update({ where: { id: personId }, data: { lastApprovedGrade } });
}

/**
 * «Pagar para desbloquear» (17/12, Jhonny): un adulto que aún no cursa el bachillerato queda
 * matriculado desde su componente y recibe el link de Bold; la cuota abre ese componente al
 * pagarse. Si la cuota no llega a crearse, la matrícula se retira (y se reactiva al reintentar):
 * no queda un componente abierto sin pagar.
 */
export async function payToContinue({
  institutionId,
  personId,
  origin,
  now = new Date(),
}: {
  institutionId: string;
  personId: string;
  origin: string;
  now?: Date;
}): Promise<{ url: string }> {
  const offer = await bachilleratoOfferOf({ institutionId, personId, now });
  const first = offer?.components[0];
  if (!offer || !first || offer.price === null) {
    throw new APIError(
      'Este componente no se puede pagar en línea: habla con un tutor',
      'CONFLICT'
    );
  }
  const db = createTenantClient(institutionId);
  const person = await db.person.findFirstOrThrow({
    where: { id: personId },
    select: { email: true, documentNumber: true },
  });
  const handle = person.email ?? person.documentNumber;
  if (!handle) throw new APIError('Tu cuenta no tiene correo: habla con un tutor', 'CONFLICT');

  // Un intento anterior que no llegó a Bold se reactiva: la cohorte admite una matrícula por persona.
  const retry = await db.enrollment.findFirst({
    where: { studentId: personId, cohortId: offer.cohortId, withdrawReason: UNPAID },
    select: { id: true },
  });
  if (retry) {
    await db.auditLog.create({
      data: {
        institutionId,
        actorId: personId,
        entity: 'enrollment',
        entityId: retry.id,
        action: 'reactivated_to_pay',
        after: { startsAtModule: first.position },
        occurredAt: now,
      },
    });
  }
  const enrollmentId = retry
    ? (
        await db.enrollment.update({
          where: { id: retry.id },
          data: {
            status: 'ACTIVE',
            withdrawnAt: null,
            withdrawReason: null,
            startsAtModule: first.position,
          },
          select: { id: true },
        })
      ).id
    : (
        await enrollPerson({
          institutionId,
          actorId: personId,
          cohortId: offer.cohortId,
          personHandle: handle,
          startsAtModule: first.position,
          now,
        })
      ).enrollmentId;
  try {
    const link = await componentCheckout({
      institutionId,
      actorId: personId,
      enrollmentId,
      moduleId: first.id,
      delivery: 'redirect',
      payerEmail: null,
      origin,
      now,
    });
    return { url: link.url };
  } catch (err) {
    // Con la cuota ya creada el componente sigue bloqueado: se paga después desde «Mis pagos».
    const staged = await db.installment.findFirst({
      where: {
        status: { not: 'VOID' },
        unlockModuleIds: { has: first.id },
        paymentPlan: { enrollmentId },
      },
      select: { id: true },
    });
    if (!staged) {
      await db.enrollment.update({
        where: { id: enrollmentId },
        data: { status: 'WITHDRAWN', withdrawnAt: now, withdrawReason: UNPAID },
      });
    }
    throw err;
  }
}

/** La cohorte de bachillerato abierta más reciente: es la que recibe matrículas. */
async function openBachillerato(institutionId: string) {
  const db = createTenantClient(institutionId);
  return db.cohort.findFirst({
    where: { status: 'OPEN', program: { kind: 'BACHILLERATO' } },
    orderBy: { startsOn: 'desc' },
    select: {
      id: true,
      code: true,
      program: {
        select: {
          id: true,
          name: true,
          modules: {
            where: { archivedAt: null },
            orderBy: { position: 'asc' },
            select: { id: true, name: true, position: true },
          },
        },
      },
    },
  });
}
