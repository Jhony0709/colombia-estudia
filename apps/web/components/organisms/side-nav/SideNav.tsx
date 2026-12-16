'use client';

/**
 * SideNav: la navegación de las áreas con sesión (staff y, desde el 20/9, estudiante).
 * SSOT: reference/03-ui/layout-y-componentes.md §5, PRODUCT_DECISIONS.md 2026-09-18.
 *
 * **Revierte la decisión escrita en `AppHeader`** («a calm bar and nothing else — no sidebar,
 * no hamburger»). Aquella era correcta con cuatro destinos; el motivo del cambio no es cómo
 * está hoy sino que `app/(staff)/layout.tsx` ya nombra aliados, cartera e inclusión, y con
 * siete destinos una barra superior se parte en dos líneas y deja de ser una barra.
 *
 * Lo que costaba y hay que pagar bien: en el teléfono la navegación va detrás de un botón, y
 * un cajón hecho a mano es una trampa de accesibilidad. Desde la fase 5 de
 * plan/14-fluxus-web.md es el `AppShell` de Fluxus con `narrow="drawer"`: columna en
 * escritorio y, donde no cabe, una barra con el botón de menú y la navegación entera en un
 * cajón (`<dialog>` nativo: foco dentro, `Escape` cierra, el foco vuelve al botón, y elegir un
 * destino lo cierra aunque sea la página actual).
 *
 * `usePathname` obliga a que sea cliente. Marcar la página actual importa más que ese
 * JavaScript, igual que ya razonaba `AppHeader`.
 */

import { usePathname } from 'next/navigation';
import {
  Accessibility,
  Award,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  FileText,
  FolderOpen,
  GraduationCap,
  HeartHandshake,
  Home,
  Inbox,
  Layers,
  Library,
  Map,
  MessageCircle,
  ShieldCheck,
  Users,
  Wallet,
} from '@/components/atoms/icon';
import type { IconComponent } from '@/components/atoms/icon';
import Link from 'next/link';
import type { Route } from 'next';
import type { ReactNode } from 'react';
import { AppShell, Nav } from '@fluxus-ui/ui/react';
import { NavGroup, NavItem } from '@fluxus-ui/ui/markup';
import { LogoutButton } from '@/components/organisms/logout-dialog';
import { SpaceSwitcher } from '@/components/molecules/space-switcher';
import type { Space } from '@/lib/nav/spaces';
import { ThemeToggle } from '@/components/molecules/theme-toggle';
import type { Theme } from '@/lib/theme/theme';
import type { NavDestination } from '@/lib/nav/staff-nav';

export interface SideNavProps {
  institutionName: string;
  items: NavDestination[];
  /** Los espacios de la persona (ola 3, 23/9); con dos o más, la marca es el conmutador. */
  spaces?: Space[];
  personName: string | null;
  /**
   * Avisos sin leer. El contador va en **texto**, no en un punto de color
   * (`plan/11-ux.md:79`): un punto rojo no se lee en voz alta y no dice cuántos son.
   */
  unreadNotifications?: number;
  /** El tema elegido, leído de la cookie en el layout: el conmutador arranca en el correcto. */
  theme: Theme;
  /** Los grupos, en orden. Por defecto los de staff; el área del estudiante trae los suyos. */
  sections?: ReadonlyArray<{ key: string; label: string }>;
  /** A dónde lleva la marca. Staff: `/ingresar`; estudiante: `/aprender`. */
  homeHref?: string;
  /** El centro de notificaciones del área (staff `/notificaciones`, estudiante `/aprender/notificaciones`). */
  notificationsHref?: string;
  /** El contenido de la página: va en el `main` del armazón. */
  children?: ReactNode;
}

/**
 * `currentPath` puede llegar vacío.
 *
 * `usePathname()` devuelve `null` cuando no hay router montado —en Storybook sin
 * `parameters.nextjs.navigation`, y en la aplicación durante algunas transiciones—. Sin este
 * guardia, `null.startsWith` lanza dentro de `SideNav`, y `SideNav` vive en el layout: no se
 * cae un widget, se cae **toda el área de staff**. Lo descubrió el test-runner el 18/9,
 * reventando las cuatro stories antes de llegar a comprobar nada.
 */
/*
  Icono por destino. Vive aquí y no en `lib/nav/staff-nav.ts` para que ese módulo siga siendo
  puro y comprobable sin React. Son decorativos: van con `aria-hidden` dentro de `NavItem`, y
  el nombre del enlace lo da siempre el texto (AP8 de `ui-craft`).
*/
const ICONS: Record<string, IconComponent> = {
  '/inicio': Home,
  '/personas': Users,
  '/cohortes': GraduationCap,
  '/solicitudes': Inbox,
  '/mensajes': MessageCircle,
  '/seguimiento': HeartHandshake,
  '/contenido/temas': BookOpen,
  '/contenido/examenes': ClipboardCheck,
  '/contenido/programas': Layers,
  '/contenido/asignaturas': Library,
  '/admin/institucion': Building2,
  '/admin/inclusion/reporte': Accessibility,
  '/cartera': Wallet,
  '/admin/politicas': ShieldCheck,
  // Estudiante (20/9).
  '/aprender': Map,
  '/aprender/calendario': CalendarDays,
  '/aprender/biblioteca': FolderOpen,
  '/aprender/resultados': ChartColumn,
  '/aprender/certificados': Award,
  '/aprender/documentos': FileText,
  '/aprender/mi-cuenta': Wallet,
};

/**
 * Los rótulos de grupo, en el orden en que se pintan (6/12): el día, la operación, el plan de
 * estudios y lo que se escribe dentro de él y, al final, la configuración. Ver el porqué en
 * `lib/nav/staff-nav.ts`.
 */
const STAFF_SECTIONS = [
  { key: 'inicio', label: 'Hoy' },
  { key: 'operacion', label: 'Operación' },
  { key: 'plan', label: 'Plan de estudios' },
  { key: 'contenido', label: 'Contenido' },
  { key: 'administracion', label: 'Administración' },
] as const;

function isActive(
  currentPath: string | null,
  href: string,
  activeUnder?: readonly string[]
): boolean {
  if (!currentPath) return false;
  if (currentPath === href) return true;
  // Con `activeUnder`, solo esos prefijos: `/aprender` no debe encender con `/aprender/calendario`.
  if (activeUnder) return activeUnder.some((prefix) => currentPath.startsWith(prefix));
  return currentPath.startsWith(`${href}/`);
}

const ICON_CLASS = 'h-[18px] w-[18px]';

export function SideNav({
  institutionName,
  items,
  personName,
  unreadNotifications = 0,
  theme,
  spaces = [],
  sections = STAFF_SECTIONS,
  homeHref = '/ingresar',
  notificationsHref = '/notificaciones',
  children,
}: SideNavProps) {
  const currentPath = usePathname() as string | null;
  const brand = (
    <SpaceSwitcher
      institutionName={institutionName}
      spaces={spaces}
      homeHref={homeHref}
      className="px-3"
    />
  );

  const nav = (
    <Nav
      label="Principal"
      start={brand}
      end={
        <div className="border-border-muted space-y-1 border-t pt-4">
          <ThemeToggle theme={theme} />
          {personName && <p className="type-caption text-text-muted px-3 pt-2">{personName}</p>}
          {/* Un botón, no un `NavItem`: abre el diálogo de confirmación en el sitio (23/9). */}
          <LogoutButton className="rounded-control min-h-control text-text-muted hover:bg-surface-sunken hover:text-text duration-fast ease-standard flex w-full items-center gap-3 px-3 transition-colors" />
        </div>
      }
      // Una raya sobre Notificaciones (el último de la lista): no es un destino de ningún grupo.
      className="density-compact [&_.fx-nav\_\_list>li:last-child]:border-border-muted [&_.fx-nav\_\_list>li:last-child]:mt-2 [&_.fx-nav\_\_list>li:last-child]:border-t [&_.fx-nav\_\_list>li:last-child]:pt-2"
    >
      {sections.map((section) => {
        const destinations = items.filter((item) => (item.section ?? 'operacion') === section.key);
        if (destinations.length === 0) return null;
        return (
          <NavGroup key={section.key} label={section.label}>
            {destinations.map((item) => {
              const Icon = ICONS[item.href];
              const count = item.count ?? 0;
              return (
                <NavItem
                  key={item.href}
                  as={Link}
                  href={item.href}
                  current={isActive(currentPath, item.href, item.activeUnder)}
                  icon={Icon ? <Icon className={ICON_CLASS} /> : undefined}
                  end={count > 0 ? (count > 99 ? '99+' : count) : undefined}
                >
                  {item.label}
                  {count > 0 && <span className="sr-only"> ({count} esperando)</span>}
                </NavItem>
              );
            })}
          </NavGroup>
        );
      })}
      {/* En la lista y no al pie: el cajón se cierra al elegir un destino de la lista. */}
      <NavItem
        as={Link}
        href={notificationsHref}
        current={isActive(currentPath, notificationsHref)}
        icon={<Bell className={ICON_CLASS} />}
        end={unreadNotifications > 0 ? unreadNotifications : undefined}
      >
        Notificaciones
        {unreadNotifications > 0 && (
          <span className="sr-only"> ({unreadNotifications} sin leer)</span>
        )}
      </NavItem>
    </Nav>
  );

  // En el teléfono la columna va al cajón: lo que espera (chats, solicitudes) queda en la barra.
  const waiting = items.filter((item) => (item.count ?? 0) > 0);
  const bar = (
    <>
      <div className="min-w-0 flex-1">{brand}</div>
      {waiting.map((item) => {
        const Icon = ICONS[item.href];
        const count = item.count ?? 0;
        return (
          <Link
            key={item.href}
            href={item.href as Route}
            aria-label={`${item.label}: ${count} esperando`}
            aria-current={isActive(currentPath, item.href, item.activeUnder) ? 'page' : undefined}
            className="rounded-control min-h-touch min-w-touch text-text hover:bg-surface-sunken aria-[current=page]:bg-surface-sunken inline-flex shrink-0 items-center justify-center gap-1 px-2"
          >
            {Icon && <Icon className={ICON_CLASS} />}
            <span className="type-label tabular-nums">{count > 99 ? '99+' : count}</span>
          </Link>
        );
      })}
    </>
  );

  return (
    <AppShell
      nav={nav}
      narrow="drawer"
      menuLabel="Navegación"
      closeLabel="Cerrar la navegación"
      bar={bar}
      skip={false}
      mainId="contenido"
      // Sin la columna ni los márgenes de Fluxus en el `main`: cada página trae su marco (`templates/page`).
      // La columna, de ALBA: 16rem (`w-sidenav`) y su raya a la derecha.
      className="[&_.fx-shell\_\_nav]:border-border-muted [--fx-layout-nav-width:var(--size-sidenav)] [&_.fx-shell\_\_main]:block [&_.fx-shell\_\_main]:p-0 [&_.fx-shell\_\_nav]:border-r"
    >
      {children}
    </AppShell>
  );
}
