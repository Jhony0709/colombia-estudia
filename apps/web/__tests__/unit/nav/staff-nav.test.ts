/** @jest-environment node */
/**
 * Tests for the staff navigation.
 * SSOT: docs/estado.md §UI
 */

import type { Capability, Scope } from '@colombia-estudia/domain';
import { buildStaffNav } from '@/lib/nav/staff-nav';

const caps = (...list: Capability[]): Map<Capability, Scope[]> =>
  new Map(list.map((c) => [c, [{ institution: true } as Scope]]));

describe('buildStaffNav', () => {
  // Operación arriba (6/12); debajo, el orden de creación de un curso (19/9): programa y
  // taller antes que tema y cuestionario; la configuración, al final.
  it('a un ADMIN le da todos los destinos: Operación arriba y el plan en el orden de creación', () => {
    expect(
      buildStaffNav(
        caps('people.manage', 'cohort.manage', 'lesson.author', 'institution.manage')
      ).map((i) => i.href)
    ).toEqual([
      '/inicio',
      '/solicitudes',
      '/mensajes',
      '/seguimiento',
      '/cohortes',
      '/personas',
      '/contenido/programas',
      '/contenido/asignaturas',
      '/contenido/temas',
      '/contenido/examenes',
      '/admin/institucion',
      '/admin/politicas',
    ]);
  });

  // Un INSTRUCTOR tiene lesson.author y ninguna de las de operaciones: escribe temas y
  // cuestionarios, pero programas y talleres siguen pidiendo institution.manage.
  it('a un INSTRUCTOR le enseña lo que escribe, no la forma del programa', () => {
    expect(buildStaffNav(caps('lesson.author', 'lesson.read')).map((i) => i.href)).toEqual([
      '/inicio',
      '/contenido/temas',
      '/contenido/examenes',
    ]);
  });

  it('hides the institution link from OPERATIONS', () => {
    expect(
      buildStaffNav(caps('people.manage', 'cohort.manage', 'billing.manage')).map((i) => i.href)
    ).toEqual([
      '/inicio',
      '/solicitudes',
      '/mensajes',
      '/seguimiento',
      '/cohortes',
      '/personas',
      '/cartera',
    ]);
  });

  // INCLUSION_COORDINATOR solo tiene accommodation.manage: ve el reporte de inclusión y nada más (19/9).
  it('a coordinación de inclusión le enseña solo su reporte', () => {
    expect(buildStaffNav(caps('accommodation.manage')).map((i) => i.href)).toEqual([
      '/inicio',
      '/admin/inclusion/reporte',
    ]);
  });

  it('returns nothing for someone with no staff capabilities', () => {
    expect(buildStaffNav(caps('lesson.read'))).toEqual([]);
    expect(buildStaffNav(new Map())).toEqual([]);
  });

  it('treats a capability with no scopes as absent', () => {
    expect(buildStaffNav(new Map([['people.manage', []]]))).toEqual([]);
  });
});
