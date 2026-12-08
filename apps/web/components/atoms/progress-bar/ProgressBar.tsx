'use client';

/**
 * Una barra de avance (27/9). Desde el 3/12 es `Progress` de Fluxus (plan/14-fluxus-web.md): el
 * servidor pinta el valor por atributo (`data-fx-value`, sin `style` en el HTML) y un cambio llega
 * con un muelle. La altura, la pista y los tonos de ALBA van en `globals.css` (`.progress-bar`).
 *
 * `tone="on-accent"` (4/10): sobre el azul de marca (el héroe de `/aprender`), pista y relleno
 * en el color del texto sobre acento. `grow`: el relleno crece desde la izquierda al aparecer
 * (doctrina 9, `duration.normal`); con movimiento reducido, corte.
 */

import { Progress } from '@fluxus-ui/ui/react';
import { cn } from '@/lib/utils';

export interface ProgressBarProps {
  /** 0–100; se recorta a ese rango. */
  percent: number;
  /** El nombre accesible: qué avanza («Avance en Bachillerato»). */
  label: string;
  className?: string;
  tone?: 'default' | 'on-accent';
  grow?: boolean;
}

export function ProgressBar({
  percent,
  label,
  className,
  tone = 'default',
  grow = false,
}: ProgressBarProps) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <Progress
      value={value}
      label={label}
      className={cn(
        'progress-bar',
        tone === 'on-accent' && 'progress-bar--on-accent',
        grow && 'progress-bar--grow',
        className
      )}
    />
  );
}
