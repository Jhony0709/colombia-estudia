/**
 * Indicador: un número con su etiqueta y un icono. Solo el valor actual, sin «+12 % vs. mes
 * anterior» (decisión 19/9: sin histórico no hay variación honesta). El número va en rol
 * `data` (dígitos tabulares) y la etiqueta es el nombre accesible del bloque.
 * Desde el 3/12, sobre `Card` y `Stat` de Fluxus (plan/14-fluxus-web.md); la cifra conserva su tamaño.
 */

import type { IconComponent } from '@/components/atoms/icon';
import Link from 'next/link';
import { Card, Stat } from '@fluxus-ui/ui/markup';

export interface StatCardProps {
  label: string;
  value: number;
  icon: IconComponent;
  /** Si el indicador lleva a la lista filtrada que lo explica. */
  href?: string;
  /** Tono del icono; `warning` para lo que pide acción (vencidas, en mora). */
  tone?: 'info' | 'success' | 'warning';
}

const TONE = {
  info: 'bg-status-info-muted text-status-info-base',
  success: 'bg-status-success-muted text-status-success-base',
  warning: 'bg-status-warning-muted text-status-warning-base',
} as const;

export function StatCard({ label, value, icon: Icon, href, tone = 'info' }: StatCardProps) {
  const body = (
    <>
      {/* En el teléfono sin icono (4/10): cuatro tarjetas apiladas empujaban la lista, que es
          lo que la pantalla es, fuera de la primera vista. */}
      <span
        className={`rounded-control hidden size-11 shrink-0 items-center justify-center sm:inline-flex ${TONE[tone]}`}
      >
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <Stat
        className="min-w-0"
        label={label}
        value={new Intl.NumberFormat('es-CO').format(value)}
      />
    </>
  );
  // `data-link` es el atributo que la hoja de Fluxus usa para las tarjetas enlace; `LinkCard` es de cliente.
  return href ? (
    <Card as={Link} href={href} data-link="" className="stat-card">
      {body}
    </Card>
  ) : (
    <Card className="stat-card">{body}</Card>
  );
}

export function StatGrid({
  children,
  columns = 4,
}: {
  children: React.ReactNode;
  /** Cuántas tarjetas por fila en pantallas anchas. Seis cifras en filas de cuatro dejan una fila coja. */
  columns?: 3 | 4;
}) {
  return (
    <div
      className={
        columns === 3
          ? 'grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-3'
          : 'grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4'
      }
    >
      {children}
    </div>
  );
}
