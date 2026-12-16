/**
 * What the staff header shows, decided by what the person can actually do.
 * SSOT: plan/11-ux.md, packages/domain/src/capabilities.ts.
 *
 * Pure so it can be tested without a request: the rule "a door you cannot open should not be
 * on the wall" is worth a test, not a hope.
 */

import type { Capability, Scope } from '@colombia-estudia/domain';

/**
 * Un destino de la navegación de staff. **Es un dato, no un componente**: el componente que
 * lo pinta se llama `NavItem` (el de Fluxus, `@fluxus-ui/ui/markup`), y compartir nombre con él hacía
 * que un archivo no pudiera usar los dos.
 */
export interface NavDestination {
  href: string;
  label: string;
  /**
   * El rótulo del grupo en la barra lateral.
   *
   * Opcional en el tipo porque `AppHeader` —retirado— no agrupa y sus fixtures no lo traen;
   * `buildStaffNav` siempre lo rellena, así que en la aplicación nunca falta.
   */
  section?: string;
  /**
   * Prefijos bajo los que el destino cuenta como activo, además de `href` exacto. Sin esto,
   * activo = `href` o `href/…`. Lo usa «Mi programa» (`/aprender`), que también es el player
   * (`/aprender/tema/…`) pero no el calendario (`/aprender/calendario`).
   */
  activeUnder?: readonly string[];
  /** Pendientes del destino (5/11: chats esperando asesor): va sobre el icono. */
  count?: number;
}

interface NavDefinition extends NavDestination {
  /** La capacidad que abre la puerta; `'staff'` = cualquiera de las de staff. */
  capability: Capability | 'staff';
}

/**
 * Las capacidades que hacen a alguien «staff» a efectos de la barra: con cualquiera de
 * ellas, `/inicio` tiene algo que decirle (entregas, cohortes, invitaciones, cartera).
 */
const STAFF_CAPABILITIES: readonly Capability[] = [
  'institution.manage',
  'cohort.manage',
  'people.manage',
  'billing.manage',
  'lesson.author',
  'assessment.grade',
  'accommodation.manage',
];

/**
 * El orden de la pantalla (Jhonny, 6/12): **Operación arriba**, justo después de Inicio, y
 * debajo el plan de estudios y el contenido en el orden en que se crea un curso; al final, la
 * configuración. Del 19/9 al 6/12 mandaba el orden de creación de punta a punta (programa antes
 * que tema, tema publicado antes que cohorte) porque los destinos cabían a la vez; con trece y
 * una pantalla de 682 px, la mitad de Operación quedaba bajo el pliegue, y es donde el equipo
 * pasa el día: chats y solicitudes esperan a alguien. Dentro de cada grupo no cambia nada.
 */
const NAV: readonly NavDefinition[] = [
  // Ola 3 (23/9): la pantalla de situación, arriba del todo y para todo el staff.
  { href: '/inicio', label: 'Inicio', capability: 'staff', section: 'inicio' },
  // Lo que piden los estudiantes (6/10): matricularse en un curso de pago o seguir al
  // siguiente componente. Primero de Operación: es lo que alguien está esperando.
  { href: '/solicitudes', label: 'Solicitudes', capability: 'cohort.manage', section: 'operacion' },
  // Los chats de WhatsApp (5/11): lo que el bot no resuelve y espera a un asesor.
  { href: '/mensajes', label: 'Mensajes', capability: 'cohort.manage', section: 'operacion' },
  // Quien lleva 3 días o más sin estudiar (14/12): una tarjeta y a quién escribirle.
  {
    href: '/seguimiento',
    label: 'Seguimiento',
    capability: 'cohort.manage',
    section: 'operacion',
  },
  { href: '/cohortes', label: 'Cohortes', capability: 'cohort.manage', section: 'operacion' },
  { href: '/personas', label: 'Personas', capability: 'people.manage', section: 'operacion' },
  { href: '/cartera', label: 'Cartera', capability: 'billing.manage', section: 'operacion' },
  {
    href: '/admin/inclusion/reporte',
    label: 'Inclusión',
    capability: 'accommodation.manage',
    section: 'operacion',
  },
  // Nombres del modelo de negocio (7/10): programa → componente → taller → tema → cuestionario.
  {
    href: '/contenido/programas',
    label: 'Programas',
    capability: 'institution.manage',
    section: 'plan',
  },
  {
    href: '/contenido/asignaturas',
    label: 'Talleres',
    capability: 'institution.manage',
    section: 'plan',
  },
  { href: '/contenido/temas', label: 'Temas', capability: 'lesson.author', section: 'contenido' },
  {
    href: '/contenido/examenes',
    label: 'Cuestionarios',
    capability: 'lesson.author',
    section: 'contenido',
  },
  {
    href: '/admin/institucion',
    label: 'Institución',
    capability: 'institution.manage',
    section: 'administracion',
  },
  {
    href: '/admin/politicas',
    label: 'Políticas',
    capability: 'institution.manage',
    section: 'administracion',
  },
];

const has = (capabilities: Map<Capability, Scope[]>, capability: Capability) =>
  (capabilities.get(capability)?.length ?? 0) > 0;

export function buildStaffNav(capabilities: Map<Capability, Scope[]>): NavDestination[] {
  return NAV.filter((item) =>
    item.capability === 'staff'
      ? STAFF_CAPABILITIES.some((c) => has(capabilities, c))
      : has(capabilities, item.capability)
  ).map(({ href, label, section }) => ({ href, label, section }));
}
