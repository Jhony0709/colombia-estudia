/**
 * Seguimiento de inactivos (14/12, Cristian): quien tiene la matrícula activa y lleva 3 días o
 * más sin estudiar; una tarjeta por persona aunque tenga varias matrículas (16/12). Última
 * actividad = el `LearningEvent` más reciente, como «en riesgo» (`progress.service.ts`); sin
 * ninguno, cuenta desde la matrícula. El equipo le escribe desde
 * `/seguimiento` por correo o con la plantilla de WhatsApp, una vez por día y por medio.
 */

import 'server-only';

import { createTenantClient } from '@/lib/db/tenant';
import { APIError } from '@/lib/core/errors';
import { getMailer, isMailConfigured } from '@/lib/mail';
import { renderInactivityEmail } from '@/lib/mail/templates/inactivity';
import { sendTemplate } from '@/lib/whatsapp/cloud-api';
import { whatsappIdOf } from '@/features/requests/server/requests.service';

export const INACTIVE_AFTER_DAYS = 3;
const DAY_MS = 24 * 60 * 60_000;
const LIMIT = 300;

export type FollowUpChannel = 'email' | 'whatsapp';

export interface InactiveStudent {
  enrollmentId: string;
  personId: string;
  personCode: string;
  name: string;
  /** El programa por el que se le escribe: el de su actividad más reciente. */
  programName: string;
  cohortCode: string;
  /** Todas sus matrículas activas (16/12): una tarjeta por persona, no por matrícula. */
  programs: Array<{ programName: string; cohortCode: string }>;
  isMinor: boolean;
  /** ISO; nulo si nunca estudió. */
  lastActivityAt: string | null;
  days: number;
  hasEmail: boolean;
  hasWhatsapp: boolean;
  lastContact: { channel: FollowUpChannel; at: string } | null;
}

const template = () => process.env.WHATSAPP_TEMPLATE_FOLLOW_UP || null;

/** Los que pasan del umbral, los más recientes primero: son los más fáciles de recuperar. */
export async function listInactiveStudents({
  institutionId,
  now = new Date(),
}: {
  institutionId: string;
  now?: Date;
}): Promise<{ rows: InactiveStudent[]; total: number; mail: boolean; whatsapp: boolean }> {
  const db = createTenantClient(institutionId);
  const enrollments = await db.enrollment.findMany({
    where: {
      status: 'ACTIVE',
      isPreview: false,
      accessUntil: { gte: now },
      cohort: { status: { in: ['OPEN', 'CLOSED'] }, startsOn: { lte: now } },
    },
    select: {
      id: true,
      enrolledAt: true,
      isMinorAtEnrollment: true,
      student: {
        select: {
          id: true,
          code: true,
          givenName: true,
          familyName: true,
          email: true,
          phone: true,
        },
      },
      cohort: { select: { code: true, program: { select: { name: true } } } },
    },
  });
  const ids = enrollments.map((e) => e.id);
  const [events, contacts] = await Promise.all([
    db.learningEvent.groupBy({
      by: ['enrollmentId'],
      where: { enrollmentId: { in: ids } },
      _max: { occurredAt: true },
    }),
    db.auditLog.findMany({
      where: { entity: 'enrollment', action: 'inactivity_contacted', entityId: { in: ids } },
      orderBy: { occurredAt: 'desc' },
      select: { entityId: true, after: true, occurredAt: true },
    }),
  ]);
  const lastEvent = new Map(events.map((e) => [e.enrollmentId, e._max.occurredAt]));
  const lastContact = new Map<string, { channel: FollowUpChannel; at: string }>();
  for (const c of contacts) {
    if (lastContact.has(c.entityId)) continue;
    const channel = (c.after as { channel?: FollowUpChannel } | null)?.channel ?? 'email';
    lastContact.set(c.entityId, { channel, at: c.occurredAt.toISOString() });
  }

  // Una persona, una tarjeta (16/12): cuenta su actividad más reciente en cualquier programa;
  // si estudia en uno, no está inactiva aunque no entre al otro.
  const byPerson = new Map<string, typeof enrollments>();
  for (const e of enrollments) {
    byPerson.set(e.student.id, [...(byPerson.get(e.student.id) ?? []), e]);
  }
  const rows = [...byPerson.values()].flatMap((list): InactiveStudent[] => {
    const since = (e: (typeof list)[number]) => lastEvent.get(e.id) ?? e.enrolledAt;
    const main = list.reduce((a, b) => (since(b) > since(a) ? b : a));
    const days = Math.floor((now.getTime() - since(main).getTime()) / DAY_MS);
    if (days < INACTIVE_AFTER_DAYS) return [];
    const last = list
      .map((e) => lastEvent.get(e.id) ?? null)
      .reduce<Date | null>((a, b) => (b && (!a || b > a) ? b : a), null);
    const contact = list
      .map((e) => lastContact.get(e.id) ?? null)
      .reduce<InactiveStudent['lastContact']>((a, b) => (b && (!a || b.at > a.at) ? b : a), null);
    const student = main.student;
    return [
      {
        enrollmentId: main.id,
        personId: student.id,
        personCode: student.code,
        name: `${student.givenName} ${student.familyName}`.trim(),
        programName: main.cohort.program.name,
        cohortCode: main.cohort.code,
        programs: list.map((e) => ({
          programName: e.cohort.program.name,
          cohortCode: e.cohort.code,
        })),
        isMinor: list.some((e) => e.isMinorAtEnrollment),
        lastActivityAt: last ? last.toISOString() : null,
        days,
        hasEmail: Boolean(student.email),
        hasWhatsapp: whatsappIdOf(student.phone) !== null,
        lastContact: contact,
      },
    ];
  });
  rows.sort((a, b) => a.days - b.days);
  return {
    rows: rows.slice(0, LIMIT),
    total: rows.length,
    mail: isMailConfigured(),
    whatsapp: template() !== null,
  };
}

/** Escribirle: correo o plantilla de WhatsApp. Queda en la auditoría y, por WhatsApp, en su chat. */
export async function contactInactiveStudent({
  institutionId,
  actorId,
  enrollmentId,
  channel,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  enrollmentId: string;
  channel: FollowUpChannel;
  now?: Date;
}): Promise<{ sent: true }> {
  const db = createTenantClient(institutionId);
  const enrollment = await db.enrollment.findFirst({
    where: { id: enrollmentId, status: 'ACTIVE', isPreview: false },
    select: {
      id: true,
      student: { select: { id: true, givenName: true, email: true, phone: true } },
      cohort: { select: { program: { select: { name: true } } } },
      institution: {
        select: {
          name: true,
          emailFromName: true,
          supportEmail: true,
          primaryDomain: true,
          whatsappPhoneNumberId: true,
        },
      },
    },
  });
  if (!enrollment) throw new APIError('Not found', 'NOT_FOUND');

  // Una vez al día por persona, aunque se le escriba desde otra de sus matrículas.
  const siblings = await db.enrollment.findMany({
    where: { studentId: enrollment.student.id },
    select: { id: true },
  });
  const recent = await db.auditLog.findFirst({
    where: {
      entity: 'enrollment',
      entityId: { in: siblings.map((e) => e.id) },
      action: 'inactivity_contacted',
      after: { path: ['channel'], equals: channel },
      occurredAt: { gte: new Date(now.getTime() - DAY_MS) },
    },
    select: { id: true },
  });
  if (recent) throw new APIError('Ya se le escribió hoy por este medio', 'CONFLICT');

  const { student, institution } = enrollment;
  const programName = enrollment.cohort.program.name;
  if (channel === 'email') {
    if (!isMailConfigured()) throw new APIError('El correo no está configurado', 'CONFLICT');
    if (!student.email) throw new APIError('No tiene correo', 'CONFLICT');
    const mail = renderInactivityEmail({
      givenName: student.givenName,
      institutionName: institution.name,
      programName,
      origin: institution.primaryDomain
        ? `https://${institution.primaryDomain}`
        : (process.env.NEXT_PUBLIC_APP_URL ?? null),
    });
    await getMailer({
      emailFromName: institution.emailFromName,
      supportEmail: institution.supportEmail,
    }).send({ to: student.email, ...mail });
  } else {
    const name = template();
    if (!name) throw new APIError('No hay plantilla de WhatsApp para retomar chats', 'CONFLICT');
    const contact = whatsappIdOf(student.phone);
    if (!contact) throw new APIError('No tiene un celular válido', 'CONFLICT');
    const result = await sendTemplate(contact, name, [student.givenName], {
      phoneNumberId: institution.whatsappPhoneNumberId,
    });
    if (!result.sent) {
      throw new APIError(`No se pudo enviar por WhatsApp (${result.reason})`, 'INTERNAL');
    }
    await recordInChat(db, {
      institutionId,
      actorId,
      personId: student.id,
      givenName: student.givenName,
      contact,
      body: `Plantilla «${name}»: seguimiento por inactividad en ${programName}.`,
      externalId: result.id,
      now,
    });
  }

  await db.auditLog.create({
    data: {
      institutionId,
      actorId,
      entity: 'enrollment',
      entityId: enrollmentId,
      action: 'inactivity_contacted',
      after: { channel },
      occurredAt: now,
    },
  });
  return { sent: true };
}

/** El mensaje queda en su chat; si nadie lo atiende, lo toma quien escribió y la respuesta le llega. */
async function recordInChat(
  db: ReturnType<typeof createTenantClient>,
  input: {
    institutionId: string;
    actorId: string;
    personId: string;
    givenName: string;
    contact: string;
    body: string;
    externalId: string | null;
    now: Date;
  }
) {
  const { institutionId, actorId, now } = input;
  const take = { status: 'OPEN' as const, assignedToId: actorId, assignedAt: now };
  const existing = await db.conversation.findFirst({
    where: { channel: 'WHATSAPP', contact: input.contact },
    select: { id: true },
  });
  const conversationId = existing
    ? existing.id
    : (
        await db.conversation.create({
          data: {
            institutionId,
            channel: 'WHATSAPP',
            contact: input.contact,
            contactName: input.givenName,
            personId: input.personId,
            lastMessageAt: now,
            ...take,
          },
          select: { id: true },
        })
      ).id;
  if (existing) {
    await db.conversation.updateMany({
      where: { id: conversationId, status: { in: ['WAITING', 'BOT', 'CLOSED'] } },
      data: take,
    });
  }
  await db.conversationMessage.create({
    data: {
      institutionId,
      conversationId,
      direction: 'OUTBOUND',
      body: input.body,
      authorId: actorId,
      externalId: input.externalId,
      createdAt: now,
    },
  });
  await db.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } });
}
