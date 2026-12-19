import { request } from '../api';
import { readFileBytes } from '../files';

// Las formas de apps/web/features/messaging/server/conversations.service.ts (ConversationRow, ConversationDetail).
export type View = 'waiting' | 'mine' | 'open';

export interface ConversationRow {
  id: string;
  contact: string;
  contactName: string | null;
  personName: string | null;
  status: 'BOT' | 'WAITING' | 'OPEN' | 'CLOSED';
  assignedToName: string | null;
  lastMessageAt: string;
  lastMessage: { body: string; inbound: boolean } | null;
}

export interface ChatMessage {
  id: string;
  inbound: boolean;
  body: string;
  authorName: string | null;
  fromBot: boolean;
  media: { type: string; name: string | null; url: string } | null;
  /** El mensaje que cita (22/11), recortado. */
  replyTo: { body: string; inbound: boolean } | null;
  /** Los botones de respuesta que llevó (22/11). */
  buttons?: string[];
  at: string;
}

/** La próxima cuota de la persona enlazada (`nextChargeOf`), con Bold configurado. */
export interface ChatCharge {
  position: number;
  amount: number;
  dueOn: string;
  hasEmail: boolean;
}

/** «Cobro rápido» (14/12): sin cuota pendiente, los componentes siguientes con su precio. */
export interface ChatQuickCharge {
  stages: { name: string; amount: number }[];
  hasEmail: boolean;
}

/** Lo que la persona contó al bot (inscripción, certificado o cuenta). */
export interface ChatIntake {
  kind: 'ENROLL' | 'CERTIFICATE' | 'ACCOUNT';
  complete: boolean;
  fields: { label: string; value: string }[];
  consentAt: string | null;
}

/** Trámites de la persona enlazada (14/12): los abiertos y cuáles puede pedir. */
export interface ChatServices {
  open: {
    id: string;
    code: string;
    kind: 'STUDY_CERTIFICATE' | 'GRADUATION';
    status: 'AWAITING_PAYMENT' | 'PAID';
    pending: number;
    payable: boolean;
  }[];
  can: { STUDY_CERTIFICATE: boolean; GRADUATION: boolean };
  hasEmail: boolean;
}

export interface Conversation extends ConversationRow {
  assignedToId: string | null;
  personId?: string | null;
  personCode?: string | null;
  intake?: ChatIntake | null;
  services?: ChatServices | null;
  /** Fuera de las 24 h, con plantilla para retomar (22/11). */
  canFollowUp?: boolean;
  /** Ya se le envió la plantilla en las últimas 24 h (19/12). */
  followedUp?: boolean;
  canReply: boolean;
  charge: ChatCharge | null;
  quick: ChatQuickCharge | null;
  messages: ChatMessage[];
}

export const nameOf = (row: ConversationRow) => row.personName ?? row.contactName ?? row.contact;

export async function listConversations(view: View): Promise<ConversationRow[]> {
  return (await request<{ conversations: ConversationRow[] }>(`/api/conversations?view=${view}`))
    .conversations;
}

export const getConversation = (id: string) => request<Conversation>(`/api/conversations/${id}`);

export const takeConversation = (id: string) =>
  request<unknown>(`/api/conversations/${id}/take`, { method: 'POST' });

/** Con `replyToId`, cita ese mensaje; con `buttons`, hasta 3 de respuesta (22/11). */
export const replyToConversation = (
  id: string,
  body: string,
  replyToId: string | null = null,
  buttons: string[] = []
) =>
  request<unknown>(`/api/conversations/${id}/messages`, {
    method: 'POST',
    body: {
      body,
      ...(replyToId ? { replyToId } : {}),
      ...(buttons.length > 0 ? { buttons } : {}),
    },
  });

/** Nota de voz (18/12): los bytes del `.m4a` que dejó la grabadora. */
export async function sendVoiceNote(id: string, uri: string, replyToId: string | null = null) {
  const data = await readFileBytes(uri);
  const query = replyToId ? `?replyToId=${encodeURIComponent(replyToId)}` : '';
  return request<unknown>(`/api/conversations/${id}/messages/audio${query}`, {
    method: 'POST',
    bytes: { data, type: 'audio/mp4' },
  });
}

/** El link de Bold: de la próxima cuota, o con `components` por los siguientes (cobro rápido). */
export const sendPaymentLink = (id: string, delivery: 'chat' | 'email', components?: number) =>
  request<unknown>(`/api/conversations/${id}/payment-link`, {
    method: 'POST',
    body: components ? { delivery, components } : { delivery },
  });

/** Las respuestas rápidas (15/12): las del equipo (`/atajo`) y las sugeridas del bot. */
export interface QuickReplies {
  /** Las plantillas del equipo; `buttons` desde el 19/12 (un servidor de antes no lo manda). */
  team: { id: string; shortcut: string; title: string; body: string; buttons?: string[] }[];
  suggested: { id: string; text: string }[];
}

export const getQuickReplies = () => request<QuickReplies>('/api/saved-replies');

/** Lo que se guarda de una plantilla (19/12): las mismas reglas que la web. */
export interface TemplateInput {
  title: string;
  shortcut: string;
  body: string;
  buttons: string[];
}

export const createTemplate = (input: TemplateInput) =>
  request<{ id: string }>('/api/saved-replies', { method: 'POST', body: input });

export const updateTemplate = (id: string, input: TemplateInput) =>
  request<{ id: string }>(`/api/saved-replies/${id}`, { method: 'PATCH', body: input });

export const deleteTemplate = (id: string) =>
  request<unknown>(`/api/saved-replies/${id}`, { method: 'DELETE' });

export const closeConversation = (id: string) =>
  request<unknown>(`/api/conversations/${id}/close`, { method: 'POST' });

/** La huella de la bandeja, o de un chat con `id` (que además marca que se tiene a la vista). */
export async function pulse(id?: string): Promise<string> {
  const path = id ? `/api/conversations/pulse?id=${id}` : '/api/conversations/pulse';
  return (await request<{ stamp: string }>(path)).stamp;
}

/** La URL firmada del archivo, para el reproductor o el visor. */
export async function mediaUrl(path: string): Promise<string> {
  return (await request<{ url: string }>(`${path}?as=url`)).url;
}

// La ficha del chat (19/12): GET /api/conversations/[id]/file.
export interface ChatFile {
  file: {
    enrollment: {
      id: string;
      cohortId: string;
      cohortCode: string;
      status: 'ACTIVE' | 'COMPLETED' | 'WITHDRAWN';
      progress: { programName: string; percent: number } | null;
    } | null;
    more: number;
    account: {
      status: 'CURRENT' | 'OVERDUE' | 'IN_AGREEMENT' | 'PARTNER_PAID' | 'NO_PLAN';
      pending: number;
      overdue: number;
    } | null;
    route: { lastApprovedGrade: number; startGrade: number; components: number } | null;
  } | null;
  /** Pidió seguir con su bachillerato (17/12): la cohorte y por dónde entra. */
  wantsToContinue: {
    requestId: string;
    cohort: { id: string; code: string; open: boolean };
    module: { position: number; isFirst: boolean };
    handle: string | null;
    lastApprovedGrade: number | null;
    components: number;
  } | null;
  can: { createPerson: boolean; charge: boolean; enroll: boolean };
}

export const getChatFile = (id: string) => request<ChatFile>(`/api/conversations/${id}/file`);

/** Fuera de las 24 h: la plantilla aprobada, una vez al día (22/11). */
export const sendFollowUp = (id: string) =>
  request<unknown>(`/api/conversations/${id}/follow-up`, { method: 'POST' });

/** Crea la persona con lo que contó al bot y enlaza el chat (`people.manage`). */
export const createPersonFromChat = (id: string) =>
  request<{ personCode?: string }>(`/api/conversations/${id}/person`, { method: 'POST' });

/** Enlaza el chat con la cuenta que tiene ese correo (14/12). */
export const linkByEmail = (id: string, email: string) =>
  request<unknown>(`/api/conversations/${id}/link`, { method: 'POST', body: { email } });

export type ServiceRequestInput =
  { kind: 'STUDY_CERTIFICATE'; documentPlace: string; reason: string } | { kind: 'GRADUATION' };

export const requestService = (id: string, input: ServiceRequestInput) =>
  request<unknown>(`/api/conversations/${id}/service-request`, { method: 'POST', body: input });

export const sendServiceLink = (id: string, requestId: string, delivery: 'chat' | 'email') =>
  request<unknown>(`/api/conversations/${id}/service-link`, {
    method: 'POST',
    body: { requestId, delivery },
  });

/** Lo que pasaría al matricular, sin matricular (`previewEnrollment`). */
export interface EnrollmentPreview {
  person: {
    name: string;
    hasBirthDate: boolean;
    isMinor: boolean;
    guardianName: string | null;
  } | null;
  alreadyEnrolled: boolean;
  activeElsewhere: { cohortCode: string; programName: string }[];
  accessUntil: string | null;
  warning: string | null;
  blockers: ('NOT_FOUND' | 'NO_BIRTH_DATE' | 'MINOR_WITHOUT_GUARDIAN' | 'ALREADY_ENROLLED')[];
}

export const previewEnrollment = (cohortId: string, personHandle: string) =>
  request<EnrollmentPreview>(`/api/cohorts/${cohortId}/enrollments/preview`, {
    method: 'POST',
    body: { personHandle },
  });

/** Matricula desde ese componente; `null`, desde el primero. */
export const enrollFromChat = (
  cohortId: string,
  personHandle: string,
  startsAtModule: number | null
) =>
  request<unknown>(`/api/cohorts/${cohortId}/enrollments`, {
    method: 'POST',
    body: { personHandle, startsAtModule, unlockModuleIds: [] },
  });
