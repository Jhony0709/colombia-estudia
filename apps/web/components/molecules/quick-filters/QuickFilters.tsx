'use client';

/**
 * Filtros rápidos de una lista (7/12): una fila de enlaces con su cuenta, en lugar de cuatro
 * tarjetas que hacían lo mismo y ocupaban el triple. Es el `Segmented` de Fluxus con enlaces:
 * cada filtro es una URL y el activo lleva `aria-current`. Cliente porque `link` es un componente.
 */

import Link from 'next/link';
import { Segmented } from '@fluxus-ui/ui/react';

interface QuickFilter {
  href: string;
  label: string;
  count: number;
  current: boolean;
}

export function QuickFilters({ label, items }: { label: string; items: QuickFilter[] }) {
  return (
    <Segmented
      label={label}
      link={Link}
      className="[&_[data-fx-indicator]]:bg-surface-base [&_[data-fx-indicator]]:elevation-resting"
      items={items.map((item) => ({
        href: item.href,
        label: item.label,
        count: item.count,
        current: item.current,
      }))}
    />
  );
}
