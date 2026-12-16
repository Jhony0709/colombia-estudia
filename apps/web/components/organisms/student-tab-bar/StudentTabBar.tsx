'use client';

/**
 * La barra inferior de pestañas del estudiante en el teléfono (27/9, del diseño aprobado):
 * Inicio, Mi ruta, Resultados y Mis pagos (20/11) al alcance del pulgar. Sustituye al
 * segundo renglón de la barra superior, que bajo `md` hacía scroll horizontal.
 *
 * Solo bajo `lg`; en modo tarea (`<html class="task-mode">`, el player y el intento) se
 * oculta por CSS: ahí el pie ya lo ocupa la barra de «Siguiente» y dos barras abajo son una
 * de más. `<main>` lleva `pb` bajo `lg` para que el final de cada pantalla no quede debajo.
 *
 * Desde la fase 6 de plan/14-fluxus-web.md es el `BottomBar` de Fluxus: icono sobre la etiqueta
 * y la marca del destino actual que se desliza.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BottomBar } from '@fluxus-ui/ui/react';
import { NavItem } from '@fluxus-ui/ui/markup';
import { ChartColumn, House, Route, Wallet, type IconComponent } from '@/components/atoms/icon';
import type { NavDestination } from '@/lib/nav/staff-nav';
import { isActive } from '@/lib/nav/is-active';

const ICONS: Record<string, IconComponent> = {
  '/aprender': House,
  '/aprender/ruta': Route,
  '/aprender/resultados': ChartColumn,
  '/aprender/mi-cuenta': Wallet,
};

// La pestaña del tutor (7/12) se quitó el 15/12: la ayuda es el botón flotante del layout.
export function StudentTabBar({ items }: { items: NavDestination[] }) {
  const currentPath = usePathname() as string | null;
  const tabs = items.filter((item) => item.href in ICONS);
  if (tabs.length === 0) return null;

  return (
    <BottomBar
      data-student-tabbar
      label="Principal"
      // Encima del borde inferior del iPhone: el hueco de Fluxus más la zona segura.
      className="bg-surface-base border-border-muted fixed inset-x-0 bottom-0 z-20 border-t pb-[calc(var(--fx-nav-inset)+env(safe-area-inset-bottom))] lg:hidden"
    >
      {tabs.map((item) => {
        const Icon = ICONS[item.href]!;
        return (
          <NavItem
            key={item.href}
            as={Link}
            href={item.href}
            current={isActive(currentPath, item)}
            icon={<Icon className="size-5" />}
          >
            {item.label}
          </NavItem>
        );
      })}
    </BottomBar>
  );
}
