'use client';

/**
 * El marco del player en escritorio (E2, 23/9): la ruta en una columna de 15 rem a la
 * izquierda, **plegable**. Un vídeo o un texto ancho merece el sitio; quien ya sabe dónde
 * está pliega la ruta y la vuelve a abrir cuando quiera. La preferencia se guarda en el
 * navegador (`ce.rail.collapsed`), como las de lectura.
 *
 * Cliente por el estado del pliegue; `rail` y `children` llegan ya pintados del servidor.
 * En móvil pinta la ruta plegada (`mobileRail`, un `<details>`) bajo la cabecera.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { PanelLeftClose, PanelLeftOpen } from '@/components/atoms/icon';
import { cn } from '@/lib/utils';

const KEY = 'ce.rail.collapsed';

export function RouteRailFrame({
  rail,
  header,
  mobileRail,
  children,
  hideLabel,
  showLabel,
}: {
  rail: ReactNode;
  /** La cabecera del tema (27/9): en la columna del contenido, no sobre la ruta. */
  header?: ReactNode;
  /** La ruta plegada para el teléfono; va bajo la cabecera y solo se pinta bajo `lg`. */
  mobileRail: ReactNode;
  children: ReactNode;
  hideLabel: string;
  showLabel: string;
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(KEY) === '1');
    } catch {
      // Sin almacenamiento: abierta, que es lo seguro.
    }
  }, []);

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(KEY, next ? '1' : '0');
      } catch {
        // Ídem.
      }
      return next;
    });
  };

  return (
    <div
      className={cn(
        // En el teléfono (5/11), 16 px bajo la barra de tarea: con 32 el título quedaba suelto.
        'max-lg:!mt-4 lg:grid lg:items-start lg:gap-8',
        collapsed ? 'lg:grid-cols-[auto_minmax(0,1fr)]' : 'lg:grid-cols-[15rem_minmax(0,1fr)]'
      )}
    >
      {/* Pegada bajo la cabecera fija (4/10): con `top-4` el botón de plegar quedaba debajo. */}
      <aside
        className={cn(
          'sticky top-20 hidden max-h-[calc(100vh-6rem)] overflow-y-auto lg:block',
          collapsed && 'w-auto'
        )}
      >
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          className="text-text-muted hover:bg-surface-sunken hover:text-text rounded-control min-h-touch mb-2 inline-flex items-center gap-2 px-2"
        >
          {collapsed ? (
            <PanelLeftOpen aria-hidden className="size-5" />
          ) : (
            <PanelLeftClose aria-hidden className="size-5" />
          )}
          <span className={cn('type-caption', collapsed && 'sr-only')}>
            {collapsed ? showLabel : hideLabel}
          </span>
        </button>
        {!collapsed && rail}
      </aside>
      <div className="min-w-0">
        {header && <div className="mb-4 lg:mb-8">{header}</div>}
        <div className="mb-4 lg:hidden">{mobileRail}</div>
        <div className="space-y-6 lg:space-y-10">{children}</div>
      </div>
    </div>
  );
}
