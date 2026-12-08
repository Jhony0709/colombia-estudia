/** @jest-environment node */
/**
 * A dónde lleva un nombre en el panel del equipo (7/12): solo a una página que quien mira puede
 * abrir. SSOT: lib/nav/staff-links.ts.
 */

import type { Capability, Scope } from '@colombia-estudia/domain';
import { staffLinks } from '@/lib/nav/staff-links';

const caps = (...list: Capability[]): Map<Capability, Scope[]> =>
  new Map(list.map((c) => [c, [{ institution: true } as Scope]]));
const all = (links: ReturnType<typeof staffLinks>) => [
  links.person('PER-0007'),
  links.enrollment({ cohortId: 'coh-1', id: 'enr-1' }),
  links.account('enr-1'),
  links.chat('conv-1'),
  links.cohort('coh-1'),
];

it('con las capacidades de operación lleva a la ficha, la matrícula, la cartera y el chat', () => {
  expect(all(staffLinks(caps('people.manage', 'cohort.manage', 'billing.manage')))).toEqual([
    '/personas/PER-0007',
    '/cohortes/coh-1/matriculas/enr-1',
    '/cartera/enr-1',
    '/mensajes/conv-1',
    '/cohortes/coh-1',
  ]);
});

it('cada enlace pide la capacidad de su página', () => {
  expect(all(staffLinks(caps('cohort.manage')))).toEqual([
    null,
    '/cohortes/coh-1/matriculas/enr-1',
    null,
    '/mensajes/conv-1',
    '/cohortes/coh-1',
  ]);
  // Inclusión abre la matrícula (sus ajustes) y nada más.
  expect(all(staffLinks(caps('accommodation.manage')))).toEqual([
    null,
    '/cohortes/coh-1/matriculas/enr-1',
    null,
    null,
    null,
  ]);
  expect(all(staffLinks(caps('billing.manage')))).toEqual([
    null,
    null,
    '/cartera/enr-1',
    null,
    null,
  ]);
  expect(all(staffLinks(caps('assessment.grade')))).toEqual([null, null, null, null, null]);
});

it('sin código ni chat no hay enlace, y una capacidad sin alcance no cuenta', () => {
  const links = staffLinks(caps('people.manage', 'cohort.manage'));
  expect(links.person(null)).toBeNull();
  expect(links.chat(undefined)).toBeNull();
  expect(staffLinks(new Map([['people.manage', []]])).person('PER-0007')).toBeNull();
});
