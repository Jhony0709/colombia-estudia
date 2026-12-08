/**
 * DataTable molecule.
 * SSOT: plan/11-ux.md:56 ("tablas densas con filtros en la URL, acciones por fila"),
 *       DESIGN.md §Espaciado ("tablas en contenedor con scroll propio").
 *
 * One table markup for the whole staff area: a real `<caption>`, `<th scope="col">`, and a
 * horizontal scroll container so a dense table reflows at 320 px without pushing the page
 * sideways. The container is focusable and labelled, because a scrollable region that only
 * a mouse can reach is not reachable (WCAG 2.1.1).
 *
 * Desde la fase 6 de plan/14-fluxus-web.md es el `DataTable` de Fluxus con la API de ALBA.
 */

import type { ReactNode } from 'react';
import { DataTable as FxDataTable } from '@fluxus-ui/ui/react';
import { cn } from '@/lib/utils';

/**
 * Filas expandibles (24/9, pedido de Jhonny: «como en Basikon»). Es el patrón de
 * `TableExtended` de basikon-client: una primera columna estrecha con un chevron, y al abrir
 * una fila hija a todo lo ancho (`colSpan`) con lo que cuelga de esa fila —una subtabla, un
 * formulario—. El estado vive en quien usa la tabla (`isExpanded`/`onToggle`), así que el
 * `DataTable` sigue sin ser cliente. El botón lleva `aria-expanded` y `aria-controls` a la
 * fila hija; el nombre accesible dice de qué fila se trata («Mostrar módulos de COC-1»).
 */
export interface DataTableExpandable<T> {
  isExpanded: (row: T) => boolean;
  onToggle: (row: T) => void;
  /** Lo que se pinta debajo de la fila cuando está abierta. */
  content: (row: T) => ReactNode;
  /** Nombre accesible del botón, según esté abierta o cerrada. */
  label: (row: T, expanded: boolean) => string;
}

export interface DataTableColumn<T> {
  /** Stable key, used for React and nothing else. */
  key: string;
  /** Texto, o un nodo (la casilla de «seleccionar todo», 19/9). Si es nodo, da `headerLabel`. */
  header: ReactNode;
  /** Nombre de la columna para lectores cuando `header` no es texto. */
  headerLabel?: string;
  cell: (row: T) => ReactNode;
  /** Columna estrecha (casilla, menú): sin crecer y sin partir. */
  narrow?: boolean;
  /** Numbers line up on tabular figures (DESIGN.md: rol `data`). */
  numeric?: boolean;
  /**
   * Se oculta por debajo de ese ancho (4/10): en el teléfono la tabla enseña lo que identifica
   * la fila y lo que se hace con ella; el resto vive en la ficha. Nunca la primera columna.
   * Desde la fase 6 mide la tabla, no la ventana (`HIDE_BELOW`).
   */
  hideBelow?: 'sm' | 'md' | 'lg';
}

/** Ancho de la tabla, en rem, por debajo del cual se oculta: `md` a 768 px sin columna lateral, `lg` en un portátil. */
const HIDE_BELOW = { sm: 24, md: 32, lg: 48 } as const;

export interface DataTableProps<T> {
  /** Describes the table for someone who cannot see it. Not decorative. */
  caption: string;
  columns: Array<DataTableColumn<T>>;
  rows: T[];
  rowKey: (row: T) => string;
  /** Shown instead of the table when there is nothing — never an empty grid. */
  empty: ReactNode;
  /**
   * Sin tarjeta: para una tabla que ya vive dentro de una (los grupos de temas). Por defecto la
   * tabla ES la tarjeta: desde el 19/9 el área de staff es lienzo gris y lo que se lee va en
   * blanco, y una tabla suelta sobre el lienzo era lo único que quedaba sin despegar.
   */
  plain?: boolean;
  /**
   * Filas de 8 px de padding vertical en vez de 12 (ola 3 UX, 23/9): para listas largas que
   * se recorren de arriba abajo (matrículas, cartera, personas), donde la densidad ayuda a
   * comparar. No baja del objetivo presionable: las celdas con enlace siguen midiendo
   * `min-h-touch` por el enlace, no por la fila. La tabla por defecto sigue en 12.
   */
  compactRows?: boolean;
  /** Filas con hija desplegable. Ver `DataTableExpandable`. */
  expandable?: DataTableExpandable<T>;
  /**
   * Alineación vertical de las celdas. `top` (por defecto) para tablas donde una celda de
   * dos líneas se lee de arriba abajo con las demás; `middle` cuando la fila lleva botones,
   * chevrones o menús, que centrados quedan a la altura del texto (24/9, Programas).
   */
  align?: 'top' | 'middle';
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  empty,
  plain = false,
  compactRows = false,
  expandable,
  align = 'top',
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <>{empty}</>;
  }

  const byKey = new Map(rows.map((row) => [rowKey(row), row]));
  const expanded = expandable ? rows.filter(expandable.isExpanded).map(rowKey) : undefined;

  return (
    <FxDataTable
      caption={<span className="sr-only">{caption}</span>}
      columns={columns.map((column) => ({
        key: column.key,
        header: column.header,
        headerLabel: column.headerLabel,
        narrow: column.narrow,
        hideBelow: column.hideBelow && HIDE_BELOW[column.hideBelow],
      }))}
      rows={rows.map((row) => ({
        key: rowKey(row),
        cells: Object.fromEntries(
          columns.map((column) => [
            column.key,
            column.numeric ? (
              <span className="type-data">{column.cell(row)}</span>
            ) : (
              column.cell(row)
            ),
          ])
        ),
      }))}
      density={compactRows ? 'compact' : 'comfortable'}
      valign={align}
      {...(expandable && {
        expand: (row) => expandable.content(byKey.get(row.key) as T),
        expandLabel: (row, open) => expandable.label(byKey.get(row.key) as T, open),
        expanded,
        // Fluxus da la lista nueva; ALBA avisa de la fila que cambió.
        onExpandedChange: (keys) => {
          const changed = [
            ...keys.filter((k) => !expanded?.includes(k)),
            ...(expanded ?? []).filter((k) => !keys.includes(k)),
          ];
          for (const key of changed) expandable.onToggle(byKey.get(key) as T);
        },
      })}
      // ALBA parte las celdas (Fluxus no) salvo las estrechas; sin tarjeta con `plain`, con sombra si la hay.
      className={cn(
        '[&_td:not([data-narrow])]:whitespace-normal',
        plain ? 'rounded-none border-0 bg-transparent' : 'elevation-resting'
      )}
    />
  );
}
