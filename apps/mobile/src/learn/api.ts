import { request } from '../api';

// Las formas de apps/web/features/learn/server/cohort.service.ts:35-97 y outline.ts:16-63, lo
// que la app lee. Las fechas llegan en ISO.
export type CohortGate =
  | { kind: 'NO_ENROLLMENT' }
  | { kind: 'NOT_STARTED_YET'; startsOn: string }
  | { kind: 'NOT_OPEN_YET' }
  | { kind: 'ACCESS_EXPIRED'; accessUntil: string }
  | { kind: 'COMPLETED' }
  | { kind: 'WITHDRAWN' };

export type ModuleAccess =
  | { state: 'OPEN' }
  | { state: 'LOCKED' }
  | { state: 'NOT_YET'; from: string }
  | { state: 'CLOSED'; until: string };

export interface RouteItem {
  kind: 'LESSON' | 'ASSESSMENT';
  assignmentId: string;
  title: string;
  moduleId?: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  requiresSubmission?: boolean;
  form?: 'VIDEO' | 'MARKDOWN' | 'SUBMISSION' | 'ASSESSMENT';
  estimatedMinutes?: number | null;
  enabled: boolean;
  blockedBy: string | null;
  unavailableReason: 'NOT_YET' | 'CLOSED' | 'LOCKED' | null;
}

export interface RouteModule {
  id: string;
  name: string;
  /** Su portada (19/12), firmada por 10 minutos; nula si el equipo no la subió. */
  coverUrl?: string | null;
  access: ModuleAccess;
  installment: { position: number; amount: number } | null;
  items: RouteItem[];
}

export interface CohortSummary {
  id: string;
  name: string;
  programName: string;
  programFree: boolean;
}

export interface CohortOutline {
  gate: CohortGate | null;
  enrollmentId: string | null;
  cohort: CohortSummary | null;
  modules: RouteModule[];
  resume: RouteItem | null;
  /** Lo siguiente de la ruta; `unavailableReason: 'LOCKED'` es un componente por habilitar. */
  upcoming?: RouteItem | null;
  progress: { completed: number; total: number };
  partnerFunded: boolean;
  awaitingPlan: boolean;
}

export interface MyEnrollment {
  enrollmentId: string;
  cohort: CohortSummary;
}

export async function listEnrollments(): Promise<MyEnrollment[]> {
  return (await request<{ enrollments: MyEnrollment[] }>('/api/learn/enrollments')).enrollments;
}

export const getOutline = (enrollmentId: string | null) =>
  request<CohortOutline>(
    enrollmentId ? `/api/learn/cohort?enrollmentId=${enrollmentId}` : '/api/learn/cohort'
  );

export async function unreadNotifications(): Promise<number> {
  return (await request<{ unread: number }>('/api/notifications?limit=1')).unread;
}

/** En la app, el tema y (18/12) el examen. */
export const pathOf = (item: RouteItem) =>
  item.kind === 'ASSESSMENT'
    ? `/examen/${item.assignmentId}`
    : `/aprender/tema/${item.assignmentId}`;

// «Tu bachillerato» (17/12 en la web, 18/12 en la app): features/learn/server/continue.service.ts.
export interface BachilleratoOffer {
  lastApprovedGrade: number | null;
  isMinor: boolean;
  components: { id: string; name: string; position: number }[];
  route: { startGrade: number; components: number; fromComponent: number } | null;
}

export async function getOffer(): Promise<BachilleratoOffer | null> {
  return (await request<{ offer: BachilleratoOffer | null }>('/api/learn/continue')).offer;
}

/** Solo guarda el grado, para ver la ruta. */
export const saveGrade = (lastApprovedGrade: number) =>
  request<unknown>('/api/learn/continue', { method: 'PUT', body: { lastApprovedGrade } });

/** Deja la solicitud para el tutor y trae el WhatsApp con el mensaje ya escrito. */
export const askTutor = (lastApprovedGrade: number) =>
  request<{ whatsapp: string | null }>('/api/learn/continue', {
    method: 'POST',
    body: { lastApprovedGrade },
  });

/** Pedir que habiliten un componente (6/10): cuándo lo pidió, si sigue abierta. */
export async function unlockRequestedAt(
  enrollmentId: string,
  moduleId: string
): Promise<string | null> {
  return (
    await request<{ requestedAt: string | null }>(
      `/api/learn/enrollments/${enrollmentId}/modules/${moduleId}/request`
    )
  ).requestedAt;
}

export async function requestUnlock(enrollmentId: string, moduleId: string): Promise<string> {
  return (
    await request<{ requestedAt: string }>(
      `/api/learn/enrollments/${enrollmentId}/modules/${moduleId}/request`,
      { method: 'POST' }
    )
  ).requestedAt;
}
