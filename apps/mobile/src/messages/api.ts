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

export interface Conversation extends ConversationRow {
  assignedToId: string | null;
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

/** Con `replyToId`, cita ese mensaje: WhatsApp lo muestra encima (22/11). */
export const replyToConversation = (id: string, body: string, replyToId: string | null = null) =>
  request<unknown>(`/api/conversations/${id}/messages`, {
    method: 'POST',
    body: replyToId ? { body, replyToId } : { body },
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
  team: { id: string; shortcut: string; title: string; body: string }[];
  suggested: { id: string; text: string }[];
}

export const getQuickReplies = () => request<QuickReplies>('/api/saved-replies');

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
