'use client';

/**
 * La barra superior del área del estudiante (21/9), a la manera de Coursera.
 * SSOT: reference/01-routing/routes.md:27-38, plan/01:40-46.
 *
 * El 20/9 el estudiante pasó a la barra lateral del staff; el 21/9, tras recorrer Coursera,
 * vuelve a una barra arriba: quien estudia tiene tres destinos de estudio y una pantalla que
 * a menudo es un celular, y la columna lateral le quitaba a la ruta del player (`RouteRail`)
 * el sitio que necesita. Lo del staff sigue en `SideNav`; esto es solo para `(student)`.
 *
 * Composición: marca → destinos de «Estudiar» como pestañas → a la derecha, campana con
 * contador (desde el 5/10 abre los últimos avisos: `NotificationMenu`) y el menú de la
 * persona (iniciales) con «Mi historial», el tema y «Cerrar sesión».
 * Por debajo de `md` las pestañas bajan a una segunda fila:
 * siempre en el DOM, siempre alcanzables con teclado, sin cajón. Salvo con
 * `primaryNav="desktop"` (27/9): el área del estudiante tiene barra de pestañas abajo por
 * debajo de `lg` (`StudentTabBar`) y los mismos tres destinos arriba y abajo eran ruido
 * (Jhonny lo vio en el móvil). `(familia)` no tiene barra abajo y conserva la fila.
 *
 * Desde la fase 6 de plan/14-fluxus-web.md las pestañas son el `TopBar` de Fluxus (la marca del
 * destino actual se desliza); la marca y la cuenta siguen fuera del `<nav>`, como antes.
 */

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { TopBar } from '@fluxus-ui/ui/react';
import { NavItem } from '@fluxus-ui/ui/markup';
import { LogoutDialog } from '@/components/organisms/logout-dialog';
import {
  Award,
  BarChart3,
  ChevronDown,
  FileText,
  Library,
  LogOut,
  Mail,
  MessageCircle,
  Monitor,
  Moon,
  Sun,
  Users,
  Wallet,
  type IconComponent,
} from '@/components/atoms/icon';
import { SpaceSwitcher } from '@/components/molecules/space-switcher';
import { NotificationMenu } from '@/components/organisms/notification-menu';
import type { Space } from '@/lib/nav/spaces';
import {
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownSection,
  DropdownTrigger,
} from '@/components/molecules/dropdown';
import type { NavDestination } from '@/lib/nav/staff-nav';
import { toTheme, type Theme } from '@/lib/theme/theme';
import { applyTheme, THEME_OPTIONS } from '@/lib/theme/apply-theme';
import { isActive } from '@/lib/nav/is-active';
import { cn } from '@/lib/utils';

/**
 * Un destino con `activeUnder` se marca **solo** por su ruta exacta y esos prefijos (23/9):
 * «Mis programas» es `/aprender`, y con la regla «href o href/…» quedaba marcado también en
 * Resultados, Constancias y Mi cuenta, que cuelgan de `/aprender/` sin ser la ruta. Los
 * destinos sin `activeUnder` conservan la regla de prefijo (`/aprender/biblioteca/…`).
 */

/** Icono de cada destino de «Mi historial»; uno nuevo sin icono sale sin él, no rompe. */
const PERSONAL_ICONS: Record<string, IconComponent> = {
  '/aprender/resultados': BarChart3,
  '/aprender/certificados': Award,
  '/aprender/documentos': FileText,
  '/aprender/mi-cuenta': Wallet,
  '/aprender/biblioteca': Library,
  '/familia': Users,
};

const THEME_ICONS: Record<Theme, IconComponent> = { light: Sun, dark: Moon, system: Monitor };

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

export function StudentTopNav({
  institutionName,
  items,
  personName,
  unreadNotifications = 0,
  theme,
  spaces = [],
  homeHref = '/aprender',
  notificationsHref = '/aprender/notificaciones',
  primaryNav = 'always',
  advisor = null,
}: {
  institutionName: string;
  items: NavDestination[];
  personName: string | null;
  unreadNotifications?: number;
  theme: Theme;
  /** Los espacios de la persona (ola 3, 23/9); con dos o más, la marca es el conmutador. */
  spaces?: Space[];
  homeHref?: string;
  notificationsHref?: string;
  /** `desktop`: los destinos solo desde `lg`; por debajo los pone la barra de pestañas. */
  primaryNav?: 'always' | 'desktop';
  /** Escribir a un tutor desde cualquier página (7/12): WhatsApp si hay teléfono, correo si no. */
  advisor?: { href: string; external: boolean } | null;
}) {
  const currentPath = usePathname() as string | null;
  const router = useRouter();
  const [currentTheme, setCurrentTheme] = useState<Theme>(theme);
  const [logoutOpen, setLogoutOpen] = useState(false);

  // «Mis programas» es la raíz y también el player: los destinos que no tienen prefijo propio
  // se marcan por `activeUnder`; los demás por su ruta.
  const primary = items.filter((item) => item.section !== 'historial');
  const personal = items.filter((item) => item.section === 'historial');

  return (
    <header
      data-student-nav
      className="bg-surface-base border-border-muted sticky top-0 z-10 border-b"
    >
      <div className="max-w-site mx-auto flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
        <SpaceSwitcher institutionName={institutionName} spaces={spaces} homeHref={homeHref} />

        <TopBar
          label="Principal"
          // Bajo `md` (familia), segunda fila. Sin desplazamiento propio: sus dos destinos caben, y un
          // `overflow` en la lista recortaba el anillo de foco (7/12).
          className={cn(
            'order-last w-full p-0 md:order-none md:w-auto md:flex-1',
            primaryNav === 'desktop' && 'hidden lg:flex'
          )}
        >
          {primary.map((item) => (
            <NavItem
              key={item.href}
              as={Link}
              href={item.href}
              current={isActive(currentPath, item)}
            >
              {item.label}
            </NavItem>
          ))}
        </TopBar>

        <div className="ml-auto flex items-center gap-1">
          {advisor && (
            <a
              href={advisor.href}
              {...(advisor.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              aria-label={
                advisor.external
                  ? 'Escribir a un tutor por WhatsApp (se abre en una pestaña nueva)'
                  : 'Escribir a un tutor por correo'
              }
              // Desde `lg`: por debajo la ayuda es el botón flotante del layout (15/12), y aquí partía la barra en dos filas.
              className="text-text hover:bg-surface-sunken rounded-control min-h-touch type-label hidden items-center gap-1.5 px-2 lg:inline-flex"
            >
              {advisor.external ? (
                <MessageCircle aria-hidden className="size-5 shrink-0" />
              ) : (
                <Mail aria-hidden className="size-5 shrink-0" />
              )}
              Tutor
            </a>
          )}
          <NotificationMenu href={notificationsHref} unread={unreadNotifications} />

          <Dropdown>
            <DropdownTrigger>
              <button
                type="button"
                aria-label={personName ? `Menú de ${personName}` : 'Menú de la cuenta'}
                className="text-text hover:bg-surface-sunken rounded-control min-h-touch data-[state=open]:bg-surface-sunken inline-flex items-center gap-2 px-2"
              >
                <span
                  aria-hidden="true"
                  className="bg-accent-base text-text-on-accent type-label inline-flex size-8 items-center justify-center rounded-full"
                >
                  {personName ? initialsOf(personName) : '?'}
                </span>
                <span className="type-caption hidden max-w-40 truncate lg:inline">
                  {personName}
                </span>
                <ChevronDown className="text-text-muted size-4" aria-hidden="true" />
              </button>
            </DropdownTrigger>
            <DropdownMenu aria-label="Mi cuenta">
              {personal.length > 0 && (
                <DropdownSection title="Mi historial" showDivider>
                  {personal.map((item) => {
                    const Icon = PERSONAL_ICONS[item.href];
                    return (
                      <DropdownItem
                        key={item.href}
                        itemKey={item.href}
                        startContent={Icon ? <Icon /> : null}
                        onSelect={() => router.push(item.href)}
                      >
                        {item.label}
                      </DropdownItem>
                    );
                  })}
                </DropdownSection>
              )}
              {/* El tema vive aquí desde el 22/9 (antes, tres botones sueltos en la barra):
                  una fila de tres iconos, radios de Radix, el elegido con fondo. */}
              <DropdownSection
                showDivider
                layout="row"
                selectionMode="single"
                selectedKey={currentTheme}
                onSelectionChange={(key) => {
                  const next = toTheme(key);
                  setCurrentTheme(next);
                  applyTheme(next);
                }}
              >
                {THEME_OPTIONS.map((option) => {
                  const Icon = THEME_ICONS[option.value];
                  return (
                    <DropdownItem
                      key={option.value}
                      itemKey={option.value}
                      startContent={<Icon />}
                      iconOnly
                    >
                      {option.label}
                    </DropdownItem>
                  );
                })}
              </DropdownSection>
              <DropdownItem
                itemKey="logout"
                startContent={<LogOut />}
                // Diferido: si el diálogo se abre en el mismo tic, el menú se queda abierto detrás
                // (visto el 23/9). Con el menú ya cerrado, el diálogo toma el foco limpio.
                onSelect={() => window.setTimeout(() => setLogoutOpen(true), 0)}
              >
                Cerrar sesión
              </DropdownItem>
            </DropdownMenu>
          </Dropdown>
          {/* Fuera del menú: el menú se cierra al elegir y el diálogo vive aparte (23/9). */}
          <LogoutDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
        </div>
      </div>
    </header>
  );
}
