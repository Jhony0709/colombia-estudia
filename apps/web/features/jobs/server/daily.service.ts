/**
 * El job diario. SSOT: endpoints.md:103, plan/09 §7, plan/08 §3/§5/§6.
 *
 * Una pasada por institución, idempotente: cada aviso lleva `dedupeKey` (cuota + día,
 * sesión + ventana, intento…) y cada emisión choca contra un índice único. Correrlo dos
 * veces el mismo día no manda nada dos veces. Al final, `AuditLog job.daily` con los
 * conteos, que es lo que se mira cuando alguien pregunta «¿corrió anoche?».
 *
 * Qué hace, en orden:
 * 1. cierra intentos vencidos (`expireIfDue`);
 * 2. emite constancias y cierra matrículas completas;
 * 3. acuerdos cumplidos → `FULFILLED`; acuerdos con cuota vencida → aviso a operación;
 *    trámites sin pagar en su plazo → cancelados y su cuota anulada (14/12), antes de avisar mora;
 * 4. cuotas vencidas → aviso al pagador, solo si `notifyPayerOnOverdue` (y correo, si hay);
 *    con la misma política, un aviso por cuota a 3 días de vencer (18/12);
 * 5. sesiones en vivo en las próximas 24 h → aviso a los matriculados;
 * 6. concilia pagos de pasarela sin confirmar de más de una hora;
 * 7. borra los medios que nada usa pasado el periodo de gracia (`sweepUnusedMedia`);
 * 8. borra las conversaciones de WhatsApp sin persona de la plataforma con 12 meses sin
 *    mensajes (retención, 14/11).
 */

import 'server-only';

import { bogotaDate } from '@colombia-estudia/domain';
import { createTenantClient, prisma } from '@/lib/db/tenant';
import { getMailer, isMailConfigured } from '@/lib/mail';
import { renderOverdueEmail } from '@/lib/mail/templates/overdue';
import { logger } from '@/lib/observability/logger';
import { expireIfDue } from '@/features/learn/server/attempt.service';
import { issueDueCertificates } from '@/features/certificates/server/certificates.service';
import { settleAgreements, confirmPayment } from '@/features/billing/server/billing.service';
import { syncOpenPaymentLinks } from '@/features/billing/server/account.service';
import {
  notify,
  notifyMany,
  staffPersonIds,
} from '@/features/notifications/server/notifications.service';
import { getPolicy } from '@/features/admin/server/policies.service';
import { sweepUnusedMedia } from '@/features/content/server/media.service';
import { expireServiceRequests } from '@/features/requests/server/service-requests.service';
import { removeChatMedia } from '@/features/messaging/server/chat-media.service';

export interface DailyJobReport {
  institutionId: string;
  expiredAttempts: number;
  certificatesIssued: number;
  enrollmentsCompleted: number;
  agreementsFulfilled: number;
  agreementOverdueAlerts: number;
  overdueReminders: number;
  dueSoonReminders: number;
  serviceRequestsExpired: number;
  liveSessionReminders: number;
  gatewayReconciled: number;
  mediaSwept: number;
  conversationsPurged: number;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/** Cuántos días antes del vencimiento se avisa al pagador. */
export const DUE_SOON_DAYS = 3;
const DAY_MS = 24 * 3600 * 1000;

export async function runDailyJob({ now = new Date() }: { now?: Date } = {}): Promise<
  DailyJobReport[]
> {
  const institutions = await prisma.institution.findMany({
    select: { id: true, name: true, emailFromName: true, supportEmail: true, primaryDomain: true },
  });
  const reports: DailyJobReport[] = [];
  for (const inst of institutions) {
    const report = await runForInstitution({ institution: inst, now });
    reports.push(report);
  }
  return reports;
}

async function runForInstitution({
  institution,
  now,
}: {
  institution: {
    id: string;
    name: string;
    emailFromName: string;
    supportEmail: string;
    primaryDomain: string | null;
  };
  now: Date;
}): Promise<DailyJobReport> {
  const institutionId = institution.id;
  const db = createTenantClient(institutionId);
  // Hoy en Bogotá, como `@db.Date`: una cuota que vence hoy todavía no está vencida.
  const today = new Date(`${bogotaDate(now)}T00:00:00.000Z`);
  const report: DailyJobReport = {
    institutionId,
    expiredAttempts: 0,
    certificatesIssued: 0,
    enrollmentsCompleted: 0,
    agreementsFulfilled: 0,
    agreementOverdueAlerts: 0,
    overdueReminders: 0,
    dueSoonReminders: 0,
    serviceRequestsExpired: 0,
    liveSessionReminders: 0,
    gatewayReconciled: 0,
    mediaSwept: 0,
    conversationsPurged: 0,
  };

  // 1. Intentos vencidos.
  const openAttempts = await db.attempt.findMany({
    where: { status: 'IN_PROGRESS', deadlineAt: { lte: now } },
    select: { id: true, status: true, deadlineAt: true, answers: true },
  });
  for (const a of openAttempts) {
    try {
      if (await expireIfDue({ institutionId, attempt: a, now })) report.expiredAttempts++;
    } catch (err) {
      logger.warn({ event: 'job-expire-attempt-failed', attemptId: a.id, error: String(err) });
    }
  }

  // 2. Constancias.
  try {
    const r = await issueDueCertificates({ institutionId, now });
    report.certificatesIssued = r.issued;
    report.enrollmentsCompleted = r.completedEnrollments;
  } catch (err) {
    logger.warn({ event: 'job-certificates-failed', institutionId, error: String(err) });
  }

  // 3. Acuerdos.
  report.agreementsFulfilled = await settleAgreements({ institutionId, now });
  const overdueAgreements = await db.paymentAgreement.findMany({
    where: {
      status: 'ACTIVE',
      installments: { some: { status: { in: ['OPEN', 'PARTIALLY_PAID'] }, dueOn: { lt: today } } },
    },
    select: {
      id: true,
      enrollment: {
        select: { id: true, student: { select: { givenName: true, familyName: true } } },
      },
    },
  });
  if (overdueAgreements.length > 0) {
    const ops = await staffPersonIds(institutionId, ['OPERATIONS', 'ADMIN']);
    for (const a of overdueAgreements) {
      const r = await notifyMany(institutionId, ops, {
        type: 'agreement_overdue',
        title: 'Acuerdo de pago incumplido',
        body: `${a.enrollment.student.givenName} ${a.enrollment.student.familyName} tiene una cuota del acuerdo vencida.`,
        href: `/cartera/${a.enrollment.id}`,
        dedupeKey: `agreement_overdue:${a.id}:${day(now)}`,
      });
      report.agreementOverdueAlerts += r.created;
    }
  }

  // Trámites sin pagar en su plazo (14/12): su cuota se anula antes de mirar la mora.
  try {
    report.serviceRequestsExpired = await expireServiceRequests({ institutionId, now });
  } catch (err) {
    logger.warn({ event: 'job-service-requests-failed', institutionId, error: String(err) });
  }

  // 4. Cuotas vencidas → pagador (solo con la política encendida).
  const policy = await getPolicy({ institutionId });
  if (policy.notifyPayerOnOverdue) {
    const overdue = await db.installment.findMany({
      where: { status: { in: ['OPEN', 'PARTIALLY_PAID'] }, dueOn: { lt: today } },
      select: {
        id: true,
        position: true,
        amount: true,
        dueOn: true,
        paymentPlan: {
          select: {
            payerType: true,
            payerPerson: { select: { id: true, givenName: true, email: true } },
            enrollment: {
              select: { cohort: { select: { code: true, program: { select: { name: true } } } } },
            },
          },
        },
      },
    });
    const mailer = isMailConfigured()
      ? getMailer({
          emailFromName: institution.emailFromName,
          supportEmail: institution.supportEmail,
        })
      : null;
    for (const i of overdue) {
      const payer = i.paymentPlan.payerPerson;
      if (i.paymentPlan.payerType !== 'PERSON' || !payer) continue;
      const r = await notify(institutionId, {
        personId: payer.id,
        type: 'overdue_reminder',
        title: 'Tienes una cuota vencida',
        body: `La cuota ${i.position} de ${i.paymentPlan.enrollment.cohort.program.name} ($${i.amount.toNumber().toLocaleString('es-CO')}) venció el ${day(i.dueOn)}. Puedes pagarla en «Mis pagos» o escribirnos para un acuerdo.`,
        href: '/aprender/mi-cuenta',
        dedupeKey: `overdue_reminder:${i.id}:${day(now)}`,
      });
      if (r.created) {
        report.overdueReminders++;
        if (mailer && payer.email) {
          try {
            const mail = renderOverdueEmail({
              givenName: payer.givenName,
              institutionName: institution.name,
              position: i.position,
              programName: i.paymentPlan.enrollment.cohort.program.name,
              dueOn: day(i.dueOn),
              origin: institution.primaryDomain
                ? `https://${institution.primaryDomain}`
                : (process.env.NEXT_PUBLIC_APP_URL ?? null),
            });
            await mailer.send({ to: payer.email, ...mail });
          } catch (err) {
            logger.warn({
              event: 'job-overdue-mail-failed',
              installmentId: i.id,
              error: String(err),
            });
          }
        }
      }
    }

    // Por vencer: de mañana a 3 días, una vez por cuota; las de hoy son cobros recién hechos.
    const dueSoon = await db.installment.findMany({
      where: {
        status: { in: ['OPEN', 'PARTIALLY_PAID'] },
        dueOn: { gt: today, lte: new Date(today.getTime() + DUE_SOON_DAYS * DAY_MS) },
      },
      select: {
        id: true,
        position: true,
        amount: true,
        dueOn: true,
        paymentPlan: {
          select: {
            payerType: true,
            payerPerson: { select: { id: true } },
            enrollment: { select: { cohort: { select: { program: { select: { name: true } } } } } },
          },
        },
      },
    });
    for (const i of dueSoon) {
      const payer = i.paymentPlan.payerPerson;
      if (i.paymentPlan.payerType !== 'PERSON' || !payer) continue;
      const r = await notify(institutionId, {
        personId: payer.id,
        type: 'installment_due_soon',
        title: 'Tu cuota vence pronto',
        body: `La cuota ${i.position} de ${i.paymentPlan.enrollment.cohort.program.name} ($${i.amount.toNumber().toLocaleString('es-CO')}) vence el ${day(i.dueOn)}. Puedes pagarla en «Mis pagos».`,
        href: '/aprender/mi-cuenta',
        dedupeKey: `installment_due_soon:${i.id}`,
      });
      if (r.created) report.dueSoonReminders++;
    }
  }

  // 5. Sesiones en vivo en las próximas 24 h.
  const soon = await db.liveSession.findMany({
    where: {
      archivedAt: null,
      startsAt: { gt: now, lte: new Date(now.getTime() + 24 * 3600 * 1000) },
    },
    select: {
      id: true,
      title: true,
      startsAt: true,
      cohort: {
        select: {
          enrollments: {
            where: { status: 'ACTIVE', isPreview: false },
            select: { studentId: true },
          },
        },
      },
    },
  });
  for (const s of soon) {
    const r = await notifyMany(
      institutionId,
      s.cohort.enrollments.map((e) => e.studentId),
      {
        type: 'live_session_soon',
        title: `Mañana: ${s.title}`,
        body: `Tu sesión en vivo «${s.title}» empieza el ${s.startsAt.toISOString().slice(0, 16).replace('T', ' ')} (UTC). El enlace se activa 15 minutos antes en tu calendario.`,
        href: '/aprender/calendario',
        dedupeKey: `live_session_soon:${s.id}`,
      }
    );
    report.liveSessionReminders += r.created;
  }

  // 6. Conciliación de pasarela: links abiertos que Bold ya cobró (webhook perdido) y pagos en
  // línea que quedaron sin confirmar y hoy cuadran con lo pendiente. Un pago `GATEWAY` solo
  // existe si Bold dijo que el link estaba pagado, así que aquí no se vuelve a preguntar.
  try {
    report.gatewayReconciled += await syncOpenPaymentLinks({ institutionId, now });
  } catch (err) {
    logger.warn({ event: 'job-link-sync-failed', institutionId, error: String(err) });
  }
  const stale = await db.payment.findMany({
    where: {
      method: 'GATEWAY',
      confirmedAt: null,
      voidedAt: null,
      createdAt: { lt: new Date(now.getTime() - 3600 * 1000) },
    },
    select: {
      id: true,
      amount: true,
      installment: {
        select: {
          amount: true,
          payments: { select: { amount: true, confirmedAt: true, voidedAt: true } },
        },
      },
    },
  });
  for (const p of stale) {
    try {
      const paid = p.installment.payments
        .filter((x) => x.confirmedAt && !x.voidedAt)
        .reduce((s, x) => s + x.amount.toNumber(), 0);
      if (p.amount.toNumber() === p.installment.amount.toNumber() - paid) {
        await confirmPayment({ institutionId, actorId: null, paymentId: p.id, now });
        report.gatewayReconciled++;
      }
    } catch (err) {
      logger.warn({ event: 'job-reconcile-failed', paymentId: p.id, error: String(err) });
    }
  }

  // 7. Medios sin uso. Su propio `AuditLog media.swept` lleva el detalle; aquí solo el conteo.
  try {
    report.mediaSwept = (await sweepUnusedMedia({ institutionId, now })).swept;
  } catch (err) {
    logger.warn({ event: 'job-media-sweep-failed', institutionId, error: String(err) });
  }

  // 8. Retención de mensajería: quien nunca fue persona de la plataforma, 12 meses sin escribir.
  // Los mensajes caen en cascada (`ConversationMessage.conversation onDelete: Cascade`).
  try {
    const cutoff = new Date(now);
    cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
    const stale = { personId: null, lastMessageAt: { lt: cutoff } };
    await removeChatMedia(institutionId, stale);
    report.conversationsPurged = (await db.conversation.deleteMany({ where: stale })).count;
  } catch (err) {
    logger.warn({ event: 'job-conversation-purge-failed', institutionId, error: String(err) });
  }

  await db.auditLog.create({
    data: {
      institutionId,
      actorId: null,
      entity: 'job',
      entityId: day(now),
      action: 'daily',
      after: { ...report },
      occurredAt: now,
    },
  });
  return report;
}
