import type { Me } from './session';

/** Dónde empieza cada rol (reference/03-ui/movil.md, «Sesión iniciada»). */
export type Home = '/mensajes' | '/entregas' | '/aprender';

const has = (me: Me, ...roles: string[]) => me.roles.some((role) => roles.includes(role));

/** Chat y solicitudes: los tutores. */
export const canMessage = (me: Me) => has(me, 'ADMIN', 'OPERATIONS');

/** Cobrar desde el chat: `billing.manage` (packages/domain/src/capabilities.ts). */
export const canCharge = (me: Me) => has(me, 'ADMIN', 'OPERATIONS');

/** Revisar entregas: quien califica (`assessment.grade`, 29/11). */
export const canGrade = (me: Me) => has(me, 'ADMIN', 'INSTRUCTOR');

export function homeOf(me: Me): Home | null {
  if (canMessage(me)) return '/mensajes';
  if (canGrade(me)) return '/entregas';
  if (has(me, 'STUDENT')) return '/aprender';
  return null;
}

export const isStaff = (me: Me) => canMessage(me) || canGrade(me);
