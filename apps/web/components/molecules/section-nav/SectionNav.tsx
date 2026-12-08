'use client';

/**
 * La navegación interna de una ficha larga (ola 2 UX, 23/9). Desde la fase 6 de
 * plan/14-fluxus-web.md es el `Segmented` de Fluxus. Cada pestaña es un enlace real (`href`),
 * así que funciona sin JavaScript, se comparte y vuelve con «atrás».
 *
 * No son pestañas ARIA (`role="tab"`): cada destino es una URL con su propio contenido
 * servido, no un panel escondido en la misma página. `aria-current="page"` en la activa.
 */

import Link from 'next/link';
import type { Route } from 'next';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowUpRight } from '@/components/atoms/icon';
import { Segmented } from '@fluxus-ui/ui/react';
import { cn } from '@/lib/utils';

export interface SectionNavItem {
  href: Route;
  label: string;
  /** Un número al lado del rótulo: pendientes, novedades. */
  count?: number;
  /** Lleva a otra área (4/10): se marca con una flecha para que no sorprenda perder las pestañas. */
  external?: boolean;
}

function isCurrent(item: SectionNavItem, pathname: string, search: string): boolean {
  const [path, query] = String(item.href).split('?');
  if (path !== pathname) return false;
  const wanted = new URLSearchParams(query ?? '');
  const actual = new URLSearchParams(search);
  for (const [key, value] of wanted) if (actual.get(key) !== value) return false;
  // Sin query propia, es la sección por defecto: activa solo si la URL tampoco lleva `seccion`.
  if (!query) return !actual.has('seccion');
  return true;
}

export function SectionNav({
  label,
  items,
  rowsOnPhone = false,
}: {
  label: string;
  items: SectionNavItem[];
  /** En el teléfono, en varias filas en vez de desplazarse de lado: para pocas pestañas cortas. */
  rowsOnPhone?: boolean;
}) {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const search = searchParams?.toString() ?? '';
  const current = items.find((item) => isCurrent(item, pathname, search)) ?? items[0];

  return (
    <Segmented
      label={label}
      link={Link}
      // La marca, blanca y con sombra como `SegmentedControl`: la de Fluxus apenas se ve sobre el lienzo gris.
      className={cn(
        'border-border-muted [&_[data-fx-indicator]]:bg-surface-base [&_[data-fx-indicator]]:elevation-resting -mt-2 border-b pb-2',
        rowsOnPhone && 'max-sm:[&_ul]:flex-wrap'
      )}
      items={items.map((item) => ({
        href: String(item.href),
        label: item.external ? (
          <>
            {item.label}
            <ArrowUpRight aria-hidden className="size-4" />
          </>
        ) : (
          item.label
        ),
        count: item.count !== undefined && item.count > 0 ? item.count : undefined,
        current: item === current,
      }))}
    />
  );
}
