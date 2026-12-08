/**
 * Una lista como tarjetas, solo por debajo de `sm` (7/12): en el teléfono, una tabla de tres
 * columnas en 360 px parte cada celda en muchas líneas y deja los botones en una columna
 * estrecha. La página oculta su tabla ahí (`hidden sm:block`); el vacío lo pinta ella, una vez.
 */

import type { ReactNode } from 'react';

export interface CardListProps<T> {
  /** El nombre de la lista para un lector de pantalla (el mismo `caption` de la tabla). */
  label: string;
  rows: T[];
  rowKey: (row: T) => string;
  card: (row: T) => ReactNode;
}

export function CardList<T>({ label, rows, rowKey, card }: CardListProps<T>) {
  return (
    <ul aria-label={label} className="m-0 list-none space-y-3 p-0 sm:hidden">
      {rows.map((row) => (
        <li
          key={rowKey(row)}
          className="bg-surface-base border-border-muted rounded-card elevation-resting space-y-3 border p-4"
        >
          {card(row)}
        </li>
      ))}
    </ul>
  );
}
