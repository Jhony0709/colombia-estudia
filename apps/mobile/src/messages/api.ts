import { request } from '../api';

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
  at: string;
}

export interface Conversation extends ConversationRow {
  assignedToId: string | null;
  canReply: boolean;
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

export const replyToConversation = (id: string, body: string) =>
  request<unknown>(`/api/conversations/${id}/messages`, { method: 'POST', body: { body } });

/** Nota de voz (18/12): el archivo que dejó la grabadora, por multipart; el teléfono lo lee del disco. */
export function sendVoiceNote(id: string, uri: string) {
  const form = new FormData();
  form.append('file', { uri, name: 'nota.m4a', type: 'audio/mp4' } as unknown as Blob);
  return request<unknown>(`/api/conversations/${id}/messages/audio`, {
    method: 'POST',
    body: form,
  });
}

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
