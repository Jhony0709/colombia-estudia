import { request } from '../api';

export type FollowUpChannel = 'email' | 'whatsapp';

/** `InactiveStudent` de apps/web/features/people/server/inactivity.service.ts. */
export interface InactiveStudent {
  enrollmentId: string;
  name: string;
  programName: string;
  cohortCode: string;
  isMinor: boolean;
  lastActivityAt: string | null;
  days: number;
  hasEmail: boolean;
  hasWhatsapp: boolean;
  lastContact: { channel: FollowUpChannel; at: string } | null;
}

export interface FollowUpList {
  rows: InactiveStudent[];
  total: number;
  /** El correo está configurado. */
  mail: boolean;
  /** Hay plantilla de WhatsApp. */
  whatsapp: boolean;
}

export const listInactive = () => request<FollowUpList>('/api/follow-up');

export const contact = (enrollmentId: string, channel: FollowUpChannel) =>
  request<unknown>(`/api/follow-up/${enrollmentId}`, { method: 'POST', body: { channel } });
