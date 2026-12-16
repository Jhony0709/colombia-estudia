/** @jest-environment node */
/**
 * Tests for the student navigation.
 * SSOT: reference/01-routing/routes.md:31-38
 */

import type { Capability, Scope } from '@colombia-estudia/domain';
import { buildStudentNav } from '@/lib/nav/student-nav';
import { isActive } from '@/lib/nav/is-active';

const caps = (...list: Capability[]): Map<Capability, Scope[]> =>
  new Map(list.map((c) => [c, [{ own: true } as unknown as Scope]]));

const student = caps('lesson.read', 'score.read.own');

describe('buildStudentNav', () => {
  it('shows «Resultados» once there is something to see', () => {
    expect(buildStudentNav(student, { hasResults: true }).map((i) => i.href)).toEqual([
      '/aprender',
      '/aprender/ruta',
      '/aprender/resultados',
      '/aprender/biblioteca',
      '/aprender/certificados',
      '/aprender/documentos',
    ]);
  });

  // El primer día (6/10): una pestaña vacía más no ayuda; las constancias siguen en el menú.
  it('hides «Resultados» before the first result', () => {
    const hrefs = buildStudentNav(student, { hasResults: false }).map((i) => i.href);
    expect(hrefs).not.toContain('/aprender/resultados');
    expect(hrefs).toContain('/aprender/certificados');
  });

  // 20/11: tres destinos a la vista; pagar deja de estar en el menú de la persona.
  it('puts «Mis pagos» in the bar for whoever pays', () => {
    const nav = buildStudentNav(caps('lesson.read', 'billing.read.own'));
    expect(nav.filter((i) => i.section === 'estudiar').map((i) => i.href)).toEqual([
      '/aprender',
      '/aprender/ruta',
      '/aprender/mi-cuenta',
    ]);
  });

  it('keeps the previous behaviour when the caller does not say', () => {
    expect(buildStudentNav(student).map((i) => i.href)).toContain('/aprender/resultados');
  });

  // 6/12: «Inicio» es `/aprender` y se quedaba encendido en todas sus páginas hijas.
  it('marks «Inicio» only on /aprender itself', () => {
    const nav = buildStudentNav(caps('lesson.read', 'billing.read.own'));
    const current = (path: string) => nav.filter((i) => isActive(path, i)).map((i) => i.label);
    expect(current('/aprender')).toEqual(['Inicio']);
    expect(current('/aprender/ruta')).toEqual(['Mi ruta']);
    expect(current('/aprender/mi-cuenta')).toEqual(['Mis pagos']);
    expect(current('/aprender/tema/abc')).toEqual(['Mi ruta']);
  });
});
