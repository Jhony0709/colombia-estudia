import 'server-only';

import { randomUUID } from 'node:crypto';

/**
 * La bandeja `/mensajes` (5/11): conversaciones por contacto, «Tomar chat», responder y cerrar.
 * Quien la toma es el único que responde hasta cerrarla. En WhatsApp solo se puede escribir
 * dentro de las 24 h desde su último mensaje; pasado eso, hace falta una plantilla.
 *
 * Las consultas van por el cliente base y llevan su `institutionId` a mano.
 */

import { createTenantClient, prisma } from '@/lib/db/tenant';
import { APIError } from '@/lib/core/errors';
import {
  SERVICE_WINDOW_MS,
  sendAudio,
  sendButtons,
  sendTemplate,
  sendText,
} from '@/lib/whatsapp/cloud-api';
import { objectPath, putBytes, removeObjects } from '@/lib/media/storage';
import { webmToOgg } from '@/lib/media/webm-to-ogg';
import { logger } from '@/lib/observability/logger';
import { isBoldConfigured } from '@/lib/billing/bold';
import {
  createStaffLink,
  nextChargeOf,
  type PersonCharge,
} from '@/features/billing/server/account.service';
import {
  quickChargeOfPerson,
  quickCheckout,
  type QuickStage,
} from '@/features/billing/server/component-charge.service';
import {
  createServiceRequest,
  listMyServiceRequests,
  payServiceRequest,
  serviceEligibility,
} from '@/features/requests/server/service-requests.service';
import { SERVICE_KIND_LABEL } from '@/features/requests/server/service-request-sync.service';
import { intakeSummary, type IntakeData, type IntakeKind } from '../intake';
import { CHANNEL_FEATURES, type MessagingChannel } from '../channels';
import { CSAT } from '../bot';
import { chatMediaHref } from './chat-media.service';
import { VOICE_NOTE_BODY, VOICE_NOTE_MAX_BYTES, VOICE_NOTE_TYPES, baseType } from '../voice-note';
import { approvedGradeOf } from '@/features/people/entry-route';

// El saludo y la despedida no detienen la acción: si no salen, queda en el log.
const logNotSent = (conversationId: string, err: unknown) =>
  logger.warn({ event: 'conversation-courtesy-not-sent', conversationId, error: String(err) });

export type ConversationView = 'waiting' | 'mine' | 'open' | 'bot' | 'closed';

const isUnattended = (row: { status: string; waitingSince: Date | null }) =>
  row.status === 'CLOSED' && row.waitingSince !== null;

// Una cerrada sin atender conserva la fecha: solo cuenta mientras espera.
const waitingIso = (row: { status: string; waitingSince: Date | null }) =>
  row.status === 'WAITING' ? (row.waitingSince?.toISOString() ?? null) : null;

export interface ConversationRow {
  id: string;
  contact: string;
  contactName: string | null;
  personName: string | null;
  /** El código de la persona enlazada (`/personas/[code]`), si se encontró. */
  personCode: string | null;
  status: 'BOT' | 'WAITING' | 'OPEN' | 'CLOSED';
  /** Se cerró sola tras 24 h esperando asesor (19/11): nadie la tomó. */
  unattended: boolean;
  assignedToName: string | null;
  /** Su código (`/personas/[code]`), para enlazar a su ficha. */
  assignedToCode: string | null;
  /** Desde cuándo espera asesor (ISO); nulo si no espera. */
  waitingSince: string | null;
  /** ISO */
  lastMessageAt: string;
  lastMessage: { body: string; inbound: boolean } | null;
}

const fullName = (p: { givenName: string; familyName: string } | null) =>
  p ? `${p.givenName} ${p.familyName}` : null;

export async function listConversations({
  institutionId,
  personId,
  view,
  take = 100,
}: {
  institutionId: string;
  personId: string;
  view: ConversationView;
  /** La cola al lado de un chat pide menos que la bandeja. */
  take?: number;
}): Promise<ConversationRow[]> {
  const where =
    view === 'waiting'
      ? { status: 'WAITING' as const }
      : view === 'mine'
        ? { status: 'OPEN' as const, assignedToId: personId }
        : view === 'open'
          ? { status: 'OPEN' as const }
          : view === 'bot'
            ? { status: 'BOT' as const }
            : { status: 'CLOSED' as const };
  const rows = await prisma.conversation.findMany({
    where: { institutionId, ...where },
    // Lo que espera, el que más lleva esperando primero; lo demás, lo más reciente primero.
    orderBy: view === 'waiting' ? { waitingSince: 'asc' } : { lastMessageAt: 'desc' },
    take,
    select: {
      id: true,
      contact: true,
      contactName: true,
      status: true,
      waitingSince: true,
      lastMessageAt: true,
      person: { select: { givenName: true, familyName: true, code: true } },
      assignedTo: { select: { givenName: true, familyName: true, code: true } },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { body: true, direction: true },
      },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    contact: row.contact,
    contactName: row.contactName,
    personName: fullName(row.person),
    personCode: row.person?.code ?? null,
    status: row.status,
    unattended: isUnattended(row),
    assignedToName: fullName(row.assignedTo),
    assignedToCode: row.assignedTo?.code ?? null,
    waitingSince: waitingIso(row),
    lastMessageAt: row.lastMessageAt.toISOString(),
    lastMessage: row.messages[0]
      ? { body: row.messages[0].body, inbound: row.messages[0].direction === 'INBOUND' }
      : null,
  }));
}

/**
 * Una huella barata de la bandeja o de un chat (19/11): la pantalla la consulta cada pocos
 * segundos y solo se vuelve a pedir entera cuando cambia.
 */
export async function conversationsPulse({
  institutionId,
  conversationId,
}: {
  institutionId: string;
  conversationId?: string;
}): Promise<string> {
  if (conversationId) {
    const row = await prisma.conversation.findFirst({
      where: { id: conversationId, institutionId },
      select: { status: true, assignedToId: true, lastMessageAt: true, personId: true },
    });
    return row
      ? [row.status, row.assignedToId, row.personId, row.lastMessageAt.getTime()].join('|')
      : '';
  }
  const [latest, byStatus] = await Promise.all([
    prisma.conversation.aggregate({ where: { institutionId }, _max: { lastMessageAt: true } }),
    prisma.conversation.groupBy({ by: ['status'], where: { institutionId }, _count: true }),
  ]);
  return [
    latest._max.lastMessageAt?.getTime() ?? 0,
    ...byStatus.map((s) => `${s.status}:${s._count}`).sort(),
  ].join('|');
}

/** Los chats de una persona (7/12), el más reciente primero: su ficha y su cartera enlazan aquí. */
export async function conversationsOfPerson({
  institutionId,
  personId,
}: {
  institutionId: string;
  personId: string;
}): Promise<Array<{ id: string; status: ConversationRow['status']; lastMessageAt: string }>> {
  const rows = await prisma.conversation.findMany({
    where: { institutionId, personId },
    orderBy: { lastMessageAt: 'desc' },
    take: 5,
    select: { id: true, status: true, lastMessageAt: true },
  });
  return rows.map((r) => ({ ...r, lastMessageAt: r.lastMessageAt.toISOString() }));
}

/** El chat más reciente de cada persona (7/12), para las listas: una consulta para todas. */
export async function latestChatByPerson({
  institutionId,
  personIds,
}: {
  institutionId: string;
  personIds: string[];
}): Promise<Map<string, { id: string; status: ConversationRow['status'] }>> {
  if (personIds.length === 0) return new Map();
  const rows = await prisma.conversation.findMany({
    where: { institutionId, personId: { in: personIds } },
    orderBy: { lastMessageAt: 'desc' },
    distinct: ['personId'],
    select: { id: true, status: true, personId: true },
  });
  return new Map(rows.map((r) => [r.personId!, { id: r.id, status: r.status }]));
}

export async function countWaitingConversations(institutionId: string): Promise<number> {
  return prisma.conversation.count({ where: { institutionId, status: 'WAITING' } });
}

export interface ConversationDetail extends ConversationRow {
  /** La persona de la plataforma enlazada con este número, si se encontró. */
  personId: string | null;
  /** Lo que dejó por el chat (inscripción o certificado); `complete` = respondió todo. */
  intake: {
    kind: IntakeKind;
    complete: boolean;
    fields: Array<{ label: string; value: string }>;
    /** Cuándo autorizó el tratamiento de datos por el chat (Ley 1581), ISO. */
    consentAt: string | null;
  } | null;
  assignedToId: string | null;
  /** La próxima cuota de la persona enlazada, para mandarle el link de pago (19/11). */
  charge: (PersonCharge & { hasEmail: boolean }) | null;
  /** Sin cuota pendiente: los componentes siguientes que se pueden cobrar en un link (14/12). */
  quick: { stages: Array<Omit<QuickStage, 'moduleId'>>; hasEmail: boolean } | null;
  /** Los trámites de la persona enlazada y cuáles puede pedir (14/12). */
  services: {
    open: Array<{
      id: string;
      code: string;
      kind: 'STUDY_CERTIFICATE' | 'GRADUATION';
      status: 'AWAITING_PAYMENT' | 'PAID';
      pending: number;
      payable: boolean;
    }>;
    can: { STUDY_CERTIFICATE: boolean; GRADUATION: boolean };
    hasEmail: boolean;
  } | null;
  channel: MessagingChannel;
  /** Se le puede escribir libre: escribió en las últimas 24 h. */
  canReply: boolean;
  /** Fuera de las 24 h hay plantilla configurada para retomar la conversación (22/11). */
  canFollowUp: boolean;
  /** Ya se le envió la plantilla en las últimas 24 h (19/12): hasta que responda, no otra. */
  followedUp: boolean;
  messages: Array<{
    id: string;
    inbound: boolean;
    body: string;
    authorName: string | null;
    fromBot: boolean;
    /** El mensaje que cita, recortado. */
    replyTo: { body: string; inbound: boolean } | null;
    /** Títulos de los botones de respuesta rápida que llevó. */
    buttons: string[];
    /** El archivo que mandó (27/11); nulo si no hay o no se pudo bajar. */
    media: { type: string; name: string | null; url: string } | null;
    /** ISO */
    at: string;
  }>;
}

export async function getConversation({
  institutionId,
  conversationId,
  now = new Date(),
}: {
  institutionId: string;
  conversationId: string;
  now?: Date;
}): Promise<ConversationDetail | null> {
  const row = await prisma.conversation.findFirst({
    where: { id: conversationId, institutionId },
    select: {
      id: true,
      channel: true,
      contact: true,
      contactName: true,
      status: true,
      assignedToId: true,
      waitingSince: true,
      lastInboundAt: true,
      lastMessageAt: true,
      intakeKind: true,
      intakeStep: true,
      intake: true,
      person: { select: { id: true, givenName: true, familyName: true, code: true, email: true } },
      assignedTo: { select: { givenName: true, familyName: true, code: true } },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 200,
        select: {
          id: true,
          direction: true,
          body: true,
          fromBot: true,
          createdAt: true,
          buttons: true,
          mediaType: true,
          mediaPath: true,
          mediaName: true,
          author: { select: { givenName: true, familyName: true } },
          replyTo: { select: { body: true, direction: true } },
        },
      },
    },
  });
  if (!row) return null;
  const messages = [...row.messages].reverse();
  const last = messages.at(-1) ?? null;
  const charge =
    row.person && isBoldConfigured()
      ? await nextChargeOf({ institutionId, personId: row.person.id })
      : null;
  const quick =
    row.person && !charge
      ? await quickChargeOfPerson({ institutionId, personId: row.person.id, now })
      : null;
  const services = row.person ? await servicesOf(institutionId, row.person.id) : null;
  const retakable = !inWindow(row.lastInboundAt, now) && followUpTemplate(row.channel) !== null;
  const followedUp = retakable && (await followUpSentSince(institutionId, row.id, now));
  return {
    id: row.id,
    contact: row.contact,
    contactName: row.contactName,
    personName: fullName(row.person),
    status: row.status,
    unattended: isUnattended(row),
    personId: row.person?.id ?? null,
    personCode: row.person?.code ?? null,
    assignedToId: row.assignedToId,
    assignedToName: fullName(row.assignedTo),
    assignedToCode: row.assignedTo?.code ?? null,
    waitingSince: waitingIso(row),
    lastMessageAt: row.lastMessageAt.toISOString(),
    charge: charge ? { ...charge, hasEmail: Boolean(row.person?.email) } : null,
    quick: quick
      ? {
          stages: quick.stages.map(({ name, amount }) => ({ name, amount })),
          hasEmail: Boolean(row.person?.email),
        }
      : null,
    services: services ? { ...services, hasEmail: Boolean(row.person?.email) } : null,
    intake: row.intakeKind
      ? {
          kind: row.intakeKind,
          complete: row.intakeStep === null,
          fields: intakeSummary(row.intakeKind, (row.intake ?? {}) as IntakeData),
          consentAt: ((row.intake ?? {}) as IntakeData)._consentAt ?? null,
        }
      : null,
    lastMessage: last ? { body: last.body, inbound: last.direction === 'INBOUND' } : null,
    channel: row.channel,
    canReply: inWindow(row.lastInboundAt, now),
    canFollowUp: retakable && !followedUp,
    followedUp,
    messages: messages.map((m) => ({
      id: m.id,
      inbound: m.direction === 'INBOUND',
      body: m.body,
      authorName: fullName(m.author),
      fromBot: m.fromBot,
      replyTo: m.replyTo
        ? { body: m.replyTo.body.slice(0, 160), inbound: m.replyTo.direction === 'INBOUND' }
        : null,
      buttons: buttonTitles(m.buttons),
      media:
        m.mediaType && m.mediaPath
          ? { type: m.mediaType, name: m.mediaName, url: chatMediaHref(row.id, m.id) }
          : null,
      at: m.createdAt.toISOString(),
    })),
  };
}

async function phoneNumberIdOf(institutionId: string): Promise<string | null> {
  const institution = await prisma.institution.findUnique({
    where: { id: institutionId },
    select: { whatsappPhoneNumberId: true },
  });
  return institution?.whatsappPhoneNumberId ?? null;
}

const OUT_OF_WINDOW =
  'Pasaron más de 24 horas desde su último mensaje: WhatsApp solo deja escribirle con una plantilla';

const inWindow = (lastInboundAt: Date | null, now: Date) =>
  lastInboundAt !== null && now.getTime() - lastInboundAt.getTime() < SERVICE_WINDOW_MS;

/** La plantilla para retomar un chat fuera de las 24 h; nula si no está configurada. */
const followUpTemplate = (channel: MessagingChannel) =>
  CHANNEL_FEATURES[channel].templates ? process.env.WHATSAPP_TEMPLATE_FOLLOW_UP || null : null;

/** La plantilla para retomar salió en las últimas 24 h: es una al día. */
async function followUpSentSince(institutionId: string, conversationId: string, now: Date) {
  const recent = await prisma.auditLog.findFirst({
    where: {
      institutionId,
      entity: 'conversation',
      entityId: conversationId,
      action: 'follow_up_sent',
      occurredAt: { gte: new Date(now.getTime() - SERVICE_WINDOW_MS) },
    },
    select: { id: true },
  });
  return recent !== null;
}

const buttonTitles = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.flatMap((b) =>
        typeof b === 'object' && b !== null && typeof (b as { title?: unknown }).title === 'string'
          ? [(b as { title: string }).title]
          : []
      )
    : [];

/** Envía por el canal y lo guarda como de `actorId`. Sin enviar, no se guarda. */
async function deliver(
  conversation: { id: string; contact: string; lastInboundAt: Date | null },
  {
    institutionId,
    actorId,
    body,
    now,
    replyToId = null,
    buttons = [],
    audio = null,
  }: {
    institutionId: string;
    actorId: string;
    body: string;
    now: Date;
    replyToId?: string | null;
    buttons?: string[];
    /** Nota de voz (18/12), ya en `audio/ogg` o `audio/mp4`. */
    audio?: { bytes: Uint8Array<ArrayBuffer>; mime: string } | null;
  }
) {
  if (!inWindow(conversation.lastInboundAt, now)) throw new APIError(OUT_OF_WINDOW, 'CONFLICT');
  const quoted = replyToId
    ? await prisma.conversationMessage.findFirst({
        where: { id: replyToId, conversationId: conversation.id },
        select: { id: true, externalId: true },
      })
    : null;
  if (replyToId && !quoted)
    throw new APIError('Ese mensaje no es de este chat', 'VALIDATION_ERROR');
  const phoneNumberId = await phoneNumberIdOf(institutionId);
  // Los ids `agent:n` no chocan con los del menú del bot.
  const replies = buttons.map((title, i) => ({ id: `agent:${i + 1}`, title }));
  // La nota se guarda antes de enviarla: lo que sale queda en la bandeja.
  const mediaPath = audio
    ? objectPath({
        institutionId,
        kind: 'chat',
        id: randomUUID(),
        extension: audio.mime === 'audio/ogg' ? 'ogg' : 'm4a',
      })
    : null;
  if (audio && mediaPath)
    await putBytes(
      mediaPath,
      audio.bytes.buffer.slice(audio.bytes.byteOffset, audio.bytes.byteOffset + audio.bytes.length),
      audio.mime
    );
  const result = audio
    ? await sendAudio(
        conversation.contact,
        audio.bytes,
        audio.mime,
        phoneNumberId,
        quoted?.externalId
      )
    : replies.length
      ? await sendButtons(conversation.contact, body, replies, phoneNumberId, quoted?.externalId)
      : await sendText(conversation.contact, body, phoneNumberId, quoted?.externalId);
  if (!result.sent) {
    if (mediaPath) await removeObjects([mediaPath]).catch(() => undefined);
    throw new APIError(`No se pudo enviar por WhatsApp (${result.reason})`, 'INTERNAL');
  }
  await prisma.$transaction([
    prisma.conversationMessage.create({
      data: {
        institutionId,
        conversationId: conversation.id,
        direction: 'OUTBOUND',
        body,
        authorId: actorId,
        externalId: result.id,
        ...(quoted ? { replyToId: quoted.id } : {}),
        ...(replies.length ? { buttons: replies } : {}),
        ...(audio ? { mediaType: 'audio', mediaMime: audio.mime, mediaPath } : {}),
        createdAt: now,
      },
    }),
    prisma.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: now } }),
  ]);
}

const CONVERSATION_SELECT = {
  id: true,
  channel: true,
  contact: true,
  status: true,
  assignedToId: true,
  lastInboundAt: true,
  assignedTo: { select: { givenName: true, familyName: true } },
} as const;

async function load(institutionId: string, conversationId: string) {
  const row = await prisma.conversation.findFirst({
    where: { id: conversationId, institutionId },
    select: CONVERSATION_SELECT,
  });
  if (!row) throw new APIError('Not found', 'NOT_FOUND');
  return row;
}

/**
 * «Tomar chat»: el primero gana. Se toma una que espera, una del bot o una cerrada; una que ya
 * atiende otra persona no (`CONFLICT` con su nombre). Le avisa a la persona quién la atiende.
 */
export async function takeConversation({
  institutionId,
  actorId,
  conversationId,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
  now?: Date;
}): Promise<{ status: 'OPEN' }> {
  const before = await load(institutionId, conversationId);
  if (before.status === 'OPEN' && before.assignedToId === actorId) return { status: 'OPEN' };

  const taken = await prisma.conversation.updateMany({
    where: { id: conversationId, institutionId, status: { in: ['WAITING', 'BOT', 'CLOSED'] } },
    // Quien lo toma lo está viendo: sin esto, el recordatorio le llegaría en el mismo minuto.
    data: { status: 'OPEN', assignedToId: actorId, assignedAt: now, agentSeenAt: now },
  });
  if (taken.count === 0) {
    const current = await load(institutionId, conversationId);
    const name = current.assignedTo ? current.assignedTo.givenName : 'otra persona';
    throw new APIError(`Este chat ya lo tomó ${name}`, 'CONFLICT');
  }
  await prisma.auditLog.create({
    data: {
      institutionId,
      actorId,
      entity: 'conversation',
      entityId: conversationId,
      action: 'taken',
      after: { from: before.status },
      occurredAt: now,
    },
  });

  const [actor, chat] = await Promise.all([
    prisma.person.findFirst({ where: { id: actorId, institutionId }, select: { givenName: true } }),
    prisma.conversation.findFirst({
      where: { id: conversationId, institutionId },
      select: { contactName: true, person: { select: { givenName: true } } },
    }),
  ]);
  // Dentro de las 24 h se presenta; fuera, no se puede escribir y se queda en la bandeja.
  if (
    before.lastInboundAt !== null &&
    now.getTime() - before.lastInboundAt.getTime() < SERVICE_WINDOW_MS
  ) {
    await deliver(before, {
      institutionId,
      actorId,
      body: takeGreeting(chat?.person?.givenName ?? chat?.contactName ?? null, actor?.givenName),
      now,
    }).catch((err: unknown) => logNotSent(conversationId, err));
  }
  return { status: 'OPEN' };
}

/** El saludo al tomar un chat (14/12, Cristian); sin «¿En qué te ayudo?» (17/12, Kris): ya lo dijo. */
export function takeGreeting(student: string | null, tutor: string | undefined): string {
  const first = student?.trim().split(/\s+/)[0];
  return `Hola${first ? `, ${first}` : ''} 👋 Soy ${tutor ?? 'tu tutor'}, de ALBA. Estoy para ayudarte a que logres terminar tu bachillerato.`;
}

/** Responder: solo quien la tomó. Puede citar un mensaje y llevar botones, si el canal los admite. */
export async function replyToConversation({
  institutionId,
  actorId,
  conversationId,
  body,
  replyToId = null,
  buttons = [],
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
  body: string;
  replyToId?: string | null;
  buttons?: string[];
  now?: Date;
}): Promise<{ sent: true }> {
  const conversation = await load(institutionId, conversationId);
  if (conversation.status !== 'OPEN' || conversation.assignedToId !== actorId) {
    throw new APIError('Solo responde quien tomó el chat', 'CONFLICT');
  }
  const features = CHANNEL_FEATURES[conversation.channel];
  if (replyToId && !features.quote) {
    throw new APIError('Este canal no permite citar mensajes', 'VALIDATION_ERROR');
  }
  const titles = buttons.map((b) => b.trim()).filter(Boolean);
  if (titles.length) {
    const limits = features.buttons;
    if (
      !limits ||
      titles.length > limits.max ||
      titles.some((t) => t.length > limits.titleMax) ||
      new Set(titles).size !== titles.length
    ) {
      throw new APIError('Botones no válidos para este canal', 'VALIDATION_ERROR');
    }
  }
  await deliver(conversation, {
    institutionId,
    actorId,
    body: body.trim(),
    now,
    replyToId,
    buttons: titles,
  });
  return { sent: true };
}

/** Nota de voz desde `/mensajes` (18/12, Kris): la de Chrome (WebM) sale como Ogg. */
export async function sendVoiceNote({
  institutionId,
  actorId,
  conversationId,
  bytes,
  mime,
  replyToId = null,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
  bytes: Uint8Array<ArrayBuffer>;
  mime: string;
  replyToId?: string | null;
  now?: Date;
}): Promise<{ sent: true }> {
  const conversation = await load(institutionId, conversationId);
  if (conversation.status !== 'OPEN' || conversation.assignedToId !== actorId) {
    throw new APIError('Solo responde quien tomó el chat', 'CONFLICT');
  }
  if (replyToId && !CHANNEL_FEATURES[conversation.channel].quote) {
    throw new APIError('Este canal no permite citar mensajes', 'VALIDATION_ERROR');
  }
  const type = baseType(mime);
  if (!(VOICE_NOTE_TYPES as readonly string[]).includes(type)) {
    throw new APIError('Formato de audio no admitido', 'VALIDATION_ERROR');
  }
  if (bytes.length === 0 || bytes.length > VOICE_NOTE_MAX_BYTES) {
    throw new APIError('La nota de voz está vacía o es demasiado larga', 'VALIDATION_ERROR');
  }
  let audio: { bytes: Uint8Array<ArrayBuffer>; mime: string };
  try {
    audio =
      type === 'audio/webm'
        ? { bytes: webmToOgg(bytes), mime: 'audio/ogg' }
        : { bytes, mime: type };
  } catch (err) {
    logger.warn({ event: 'voice-note-remux-failed', conversationId, error: String(err) });
    throw new APIError('No se pudo leer la grabación', 'VALIDATION_ERROR');
  }
  await deliver(conversation, {
    institutionId,
    actorId,
    body: VOICE_NOTE_BODY,
    now,
    replyToId,
    audio,
  });
  return { sent: true };
}

/**
 * Retomar un chat fuera de las 24 h (22/11): la plantilla de `WHATSAPP_TEMPLATE_FOLLOW_UP`, con
 * `{{1}}` = su nombre. Una por día: la ventana se abre cuando responda.
 */
export async function sendFollowUp({
  institutionId,
  actorId,
  conversationId,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
  now?: Date;
}): Promise<{ sent: true }> {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, institutionId },
    select: {
      ...CONVERSATION_SELECT,
      contactName: true,
      person: { select: { givenName: true } },
    },
  });
  if (!conversation) throw new APIError('Not found', 'NOT_FOUND');
  if (conversation.status !== 'OPEN' || conversation.assignedToId !== actorId) {
    throw new APIError('Solo escribe quien tomó el chat', 'CONFLICT');
  }
  if (inWindow(conversation.lastInboundAt, now)) {
    throw new APIError('Escribió hace menos de 24 horas: respóndele normal', 'CONFLICT');
  }
  const template = followUpTemplate(conversation.channel);
  if (!template) throw new APIError('No hay plantilla para retomar chats', 'CONFLICT');
  if (await followUpSentSince(institutionId, conversationId, now))
    throw new APIError('Ya se le envió la plantilla hoy; espera su respuesta', 'CONFLICT');

  const name = conversation.person?.givenName ?? conversation.contactName ?? 'hola';
  const result = await sendTemplate(conversation.contact, template, [name], {
    phoneNumberId: await phoneNumberIdOf(institutionId),
  });
  if (!result.sent) {
    throw new APIError(`No se pudo enviar por WhatsApp (${result.reason})`, 'INTERNAL');
  }
  await prisma.$transaction([
    prisma.conversationMessage.create({
      data: {
        institutionId,
        conversationId,
        direction: 'OUTBOUND',
        body: `Plantilla «${template}» para retomar la conversación.`,
        authorId: actorId,
        externalId: result.id,
        createdAt: now,
      },
    }),
    prisma.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } }),
    prisma.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'conversation',
        entityId: conversationId,
        action: 'follow_up_sent',
        after: { template },
        occurredAt: now,
      },
    }),
  ]);
  return { sent: true };
}

/**
 * «Link de pago» (19/11): la próxima cuota de la persona enlazada, por Bold. `email` se lo envía
 * Bold a su correo; `chat` lo deja en WhatsApp, dentro de las 24 h. Solo quien tomó el chat.
 * Con `components` (14/12) es el cobro rápido: un link por esos componentes siguientes.
 */
export async function sendPaymentLink({
  institutionId,
  actorId,
  conversationId,
  delivery,
  components,
  origin,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
  delivery: 'email' | 'chat';
  /** Cuántos componentes siguientes cobrar en un link; sin él, la próxima cuota. */
  components?: number;
  origin: string;
  now?: Date;
}): Promise<{ delivery: 'email' | 'chat'; amount: number }> {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, institutionId },
    select: { ...CONVERSATION_SELECT, person: { select: { id: true, email: true } } },
  });
  if (!conversation) throw new APIError('Not found', 'NOT_FOUND');
  if (conversation.status !== 'OPEN' || conversation.assignedToId !== actorId) {
    throw new APIError('Solo cobra quien tomó el chat', 'CONFLICT');
  }
  if (!conversation.person) {
    throw new APIError('Este chat no está enlazado a una persona de la plataforma', 'CONFLICT');
  }
  // Antes de crear el link: fuera de las 24 h no habría cómo dejarlo en el chat.
  if (delivery === 'chat' && !inWindow(conversation.lastInboundAt, now)) {
    throw new APIError(OUT_OF_WINDOW, 'CONFLICT');
  }

  const link =
    components === undefined
      ? await createStaffLink({
          institutionId,
          personId: conversation.person.id,
          delivery,
          payerEmail: conversation.person.email,
          origin,
          now,
        })
      : await quickLink({
          institutionId,
          actorId,
          personId: conversation.person.id,
          components,
          delivery,
          payerEmail: conversation.person.email,
          origin,
          now,
        });
  if (delivery === 'chat') {
    const what =
      'names' in link
        ? link.names.length === 1
          ? `la etapa «${link.names[0]}»`
          : `${link.names.length} etapas: ${link.names.map((n) => `«${n}»`).join(', ')}`
        : `tu cuota ${link.position}`;
    await deliver(conversation, {
      institutionId,
      actorId,
      body: `Este es el link para pagar ${what} ($${link.amount.toLocaleString('es-CO')}). Puedes pagar con tarjeta, PSE o Nequi, y vence en 24 horas:\n${link.url}`,
      now,
    });
  }
  await prisma.auditLog.create({
    data: {
      institutionId,
      actorId,
      entity: 'conversation',
      entityId: conversationId,
      action: 'payment_link_sent',
      after: {
        delivery,
        reference: link.reference,
        installmentId: link.installmentId,
        ...(components === undefined ? {} : { components }),
      },
      occurredAt: now,
    },
  });
  return { delivery, amount: link.amount };
}

/** Los trámites abiertos de la persona y cuáles puede pedir, para la ficha del chat. */
async function servicesOf(institutionId: string, personId: string) {
  const [mine, can] = await Promise.all([
    listMyServiceRequests({ institutionId, personId }),
    serviceEligibility({ institutionId, personId }),
  ]);
  const open = mine.flatMap((r) =>
    r.status === 'AWAITING_PAYMENT' || r.status === 'PAID'
      ? [
          {
            id: r.id,
            code: r.code,
            kind: r.kind,
            status: r.status,
            pending: r.pending,
            payable: r.payable,
          },
        ]
      : []
  );
  return { open, can };
}

/** Solo quien tomó el chat, con una persona enlazada; devuelve la conversación y su persona. */
async function mineWithPerson(institutionId: string, actorId: string, conversationId: string) {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, institutionId },
    select: { ...CONVERSATION_SELECT, person: { select: { id: true, email: true } } },
  });
  if (!conversation) throw new APIError('Not found', 'NOT_FOUND');
  if (conversation.status !== 'OPEN' || conversation.assignedToId !== actorId) {
    throw new APIError('Solo quien tomó el chat', 'CONFLICT');
  }
  if (!conversation.person) {
    throw new APIError('Este chat no está enlazado a una persona de la plataforma', 'CONFLICT');
  }
  return { conversation, person: conversation.person };
}

/**
 * Un trámite pedido desde el chat (14/12): lo crea a nombre de la persona enlazada, como si lo
 * pidiera ella. Con uno abierto del mismo tipo, devuelve ese.
 */
export async function requestServiceFromChat({
  institutionId,
  actorId,
  conversationId,
  kind,
  details,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
  kind: 'STUDY_CERTIFICATE' | 'GRADUATION';
  details?: { documentPlace?: string; reason?: string };
  now?: Date;
}): Promise<{ code: string; created: boolean }> {
  const { person } = await mineWithPerson(institutionId, actorId, conversationId);
  const request = await createServiceRequest({
    institutionId,
    actorId,
    personId: person.id,
    kind,
    details,
    now,
  });
  return { code: request.code, created: request.created };
}

/** El link de Bold de un trámite de la persona enlazada: al chat (24 h) o a su correo. Audita. */
export async function sendServiceLink({
  institutionId,
  actorId,
  conversationId,
  requestId,
  delivery,
  origin,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
  requestId: string;
  delivery: 'email' | 'chat';
  origin: string;
  now?: Date;
}): Promise<{ delivery: 'email' | 'chat'; amount: number }> {
  const { conversation, person } = await mineWithPerson(institutionId, actorId, conversationId);
  if (delivery === 'chat' && !inWindow(conversation.lastInboundAt, now)) {
    throw new APIError(OUT_OF_WINDOW, 'CONFLICT');
  }
  const request = await createTenantClient(institutionId).serviceRequest.findFirst({
    where: { id: requestId, personId: person.id },
    select: { code: true, kind: true },
  });
  if (!request) throw new APIError('Not found', 'NOT_FOUND');
  const link = await payServiceRequest({
    institutionId,
    personId: person.id,
    requestId,
    delivery,
    email: person.email,
    origin,
    now,
  });
  if (delivery === 'chat') {
    await deliver(conversation, {
      institutionId,
      actorId,
      body: `Este es el link para pagar tu solicitud ${request.code} (${SERVICE_KIND_LABEL[request.kind]}, $${link.amount.toLocaleString('es-CO')}). Puedes pagar con tarjeta, PSE o Nequi, y vence en 24 horas:\n${link.url}`,
      now,
    });
  }
  await prisma.auditLog.create({
    data: {
      institutionId,
      actorId,
      entity: 'conversation',
      entityId: conversationId,
      action: 'payment_link_sent',
      after: { delivery, reference: link.reference, serviceRequestId: requestId },
      occurredAt: now,
    },
  });
  return { delivery, amount: link.amount };
}

/**
 * Enlazar el chat a la cuenta de alguien por su correo (14/12): para quien escribe desde un número
 * que no está en su ficha. Cambia el enlace si ya lo había; audita los dos.
 */
export async function linkConversationByEmail({
  institutionId,
  actorId,
  conversationId,
  email,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
  email: string;
  now?: Date;
}): Promise<{ personCode: string; name: string }> {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, institutionId },
    select: { id: true, personId: true },
  });
  if (!conversation) throw new APIError('Not found', 'NOT_FOUND');
  const db = createTenantClient(institutionId);
  const person = await db.person.findFirst({
    where: { email: email.trim().toLowerCase(), anonymizedAt: null },
    select: { id: true, code: true, givenName: true, familyName: true },
  });
  if (!person) throw new APIError('No hay ninguna persona con ese correo', 'NOT_FOUND');
  if (conversation.personId !== person.id) {
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { personId: person.id },
    });
    await prisma.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'conversation',
        entityId: conversationId,
        action: 'person_linked',
        before: { personId: conversation.personId },
        after: { personId: person.id, by: 'email' },
        occurredAt: now,
      },
    });
  }
  return { personCode: person.code, name: `${person.givenName} ${person.familyName}` };
}

/** El cobro rápido de una persona: con una cuota pendiente se cobra esa, no una nueva. */
async function quickLink({
  institutionId,
  actorId,
  personId,
  components,
  delivery,
  payerEmail,
  origin,
  now,
}: {
  institutionId: string;
  actorId: string;
  personId: string;
  components: number;
  delivery: 'email' | 'chat';
  payerEmail: string | null;
  origin: string;
  now: Date;
}) {
  if (await nextChargeOf({ institutionId, personId })) {
    throw new APIError('Esta persona ya tiene una cuota por pagar: envíale ese link', 'CONFLICT');
  }
  const offer = await quickChargeOfPerson({ institutionId, personId, now });
  if (!offer) throw new APIError('Esta persona no tiene componentes por cobrar', 'CONFLICT');
  return quickCheckout({
    institutionId,
    actorId,
    enrollmentId: offer.enrollmentId,
    count: components,
    delivery,
    payerEmail,
    origin,
    now,
  });
}

/** La encuesta de cierre (22/11): tres botones; la respuesta la guarda `inbound.service.ts`. */
async function askRating(
  conversation: { id: string; contact: string; lastInboundAt: Date | null },
  institutionId: string,
  now: Date
) {
  if (!inWindow(conversation.lastInboundAt, now)) return;
  const result = await sendButtons(
    conversation.contact,
    CSAT.ask,
    CSAT.options,
    await phoneNumberIdOf(institutionId)
  );
  if (!result.sent) throw new Error(result.reason);
  await prisma.conversationMessage.create({
    data: {
      institutionId,
      conversationId: conversation.id,
      direction: 'OUTBOUND',
      body: CSAT.ask,
      fromBot: true,
      buttons: CSAT.options,
      externalId: result.id,
      createdAt: now,
    },
  });
}

/** Cerrar: quien la tomó. Se le avisa a la persona y la próxima vez la atiende el bot. */
export async function closeConversation({
  institutionId,
  actorId,
  conversationId,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
  now?: Date;
}): Promise<{ status: 'CLOSED' }> {
  const conversation = await load(institutionId, conversationId);
  if (conversation.status !== 'OPEN' || conversation.assignedToId !== actorId) {
    throw new APIError('Solo cierra quien tomó el chat', 'CONFLICT');
  }
  await deliver(conversation, {
    institutionId,
    actorId,
    body: 'Cerramos esta conversación. Si necesitas algo más, escríbenos cuando quieras.',
    now,
  }).catch((err: unknown) => logNotSent(conversationId, err));
  await askRating(conversation, institutionId, new Date(now.getTime() + 1)).catch((err: unknown) =>
    logNotSent(conversationId, err)
  );
  await prisma.$transaction([
    prisma.conversation.update({
      where: { id: conversationId },
      data: { status: 'CLOSED', waitingSince: null },
    }),
    prisma.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'conversation',
        entityId: conversationId,
        action: 'closed',
        occurredAt: now,
      },
    }),
  ]);
  return { status: 'CLOSED' };
}

/**
 * «Crear persona» desde los datos de inscripción del chat (14/11): la ficha en Personas con
 * nombre, correo y teléfono, el rol de estudiante, y la conversación enlazada. Si ya hay una
 * persona con ese correo, solo se enlaza. Después se invita y se matricula desde su ficha.
 */
export async function createPersonFromIntake({
  institutionId,
  actorId,
  conversationId,
}: {
  institutionId: string;
  actorId: string;
  conversationId: string;
}): Promise<{ personCode: string; created: boolean }> {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, institutionId },
    select: { personId: true, intakeKind: true, intakeStep: true, intake: true },
  });
  if (!conversation) throw new APIError('Conversation not found', 'NOT_FOUND');
  if (conversation.intakeKind !== 'ENROLL' || conversation.intakeStep !== null) {
    throw new APIError('Este chat no tiene datos de inscripción completos', 'CONFLICT');
  }
  const db = createTenantClient(institutionId);
  if (conversation.personId) {
    const linked = await db.person.findUniqueOrThrow({
      where: { id: conversation.personId },
      select: { code: true },
    });
    return { personCode: linked.code, created: false };
  }

  const data = (conversation.intake ?? {}) as IntakeData;
  const email = data.email?.trim().toLowerCase() ?? '';
  const [givenName = '', ...rest] = (data.fullName ?? '').trim().split(/\s+/);
  if (!email || !givenName) throw new APIError('Faltan el nombre o el correo', 'VALIDATION_ERROR');

  const existing = await db.person.findFirst({
    where: { email, anonymizedAt: null },
    select: { id: true, code: true },
  });
  const person =
    existing ??
    (await db.$transaction(async (tx) => {
      const created = await tx.person.create({
        data: {
          institutionId,
          givenName,
          familyName: rest.join(' ') || '—',
          email,
          phone: data.phone ?? null,
          lastApprovedGrade: approvedGradeOf(data.grade),
        },
        select: { id: true, code: true },
      });
      await tx.membership.create({
        data: { institutionId, personId: created.id, role: 'STUDENT' },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          entity: 'person',
          entityId: created.id,
          action: 'created_from_whatsapp',
          after: { conversationId },
        },
      });
      return created;
    }));
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { personId: person.id },
  });
  // El código lo asigna un trigger al insertar: se relee si el `create` no lo devolvió.
  const code =
    person.code ||
    (await db.person.findUniqueOrThrow({ where: { id: person.id }, select: { code: true } })).code;
  return { personCode: code, created: !existing };
}
