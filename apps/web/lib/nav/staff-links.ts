/**
 * A dónde lleva el nombre de algo en el panel del equipo (7/12): la ficha de una persona, su
 * matrícula, su cartera o su chat. Cada enlace sale solo si quien mira puede abrir esa página
 * (la misma capacidad que la página pide); si no, `null` y el nombre se queda en texto. Es la
 * regla de `staff-nav.ts` («una puerta que no se puede abrir no va en la pared») para los
 * enlaces sueltos. Puro, para probarlo sin petición.
 */

import type { Capability, Scope } from '@colombia-estudia/domain';

type Capabilities = Map<Capability, Scope[]>;

const has = (capabilities: Capabilities, capability: Capability) =>
  (capabilities.get(capability)?.length ?? 0) > 0;

interface StaffLinks {
  /** `/personas/[code]`: pide `people.manage`. */
  person: (code: string | null | undefined) => string | null;
  /** `/cohortes/[id]/matriculas/[id]`: `cohort.manage` o `accommodation.manage`. */
  enrollment: (e: { cohortId: string; id: string }) => string | null;
  /** `/cartera/[enrollmentId]`: `billing.manage`. */
  account: (enrollmentId: string) => string | null;
  /** `/mensajes/[id]`: `cohort.manage`. */
  chat: (conversationId: string | null | undefined) => string | null;
  /** `/cohortes/[id]`: `cohort.manage`. */
  cohort: (cohortId: string) => string | null;
}

export function staffLinks(capabilities: Capabilities): StaffLinks {
  const people = has(capabilities, 'people.manage');
  const enrollments =
    has(capabilities, 'cohort.manage') || has(capabilities, 'accommodation.manage');
  const billing = has(capabilities, 'billing.manage');
  const cohorts = has(capabilities, 'cohort.manage');
  return {
    person: (code) => (people && code ? `/personas/${code}` : null),
    enrollment: (e) => (enrollments ? `/cohortes/${e.cohortId}/matriculas/${e.id}` : null),
    account: (enrollmentId) => (billing ? `/cartera/${enrollmentId}` : null),
    chat: (id) => (cohorts && id ? `/mensajes/${id}` : null),
    cohort: (id) => (cohorts ? `/cohortes/${id}` : null),
  };
}
