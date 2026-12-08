'use client';

/**
 * Un control segmentado: pocas opciones excluyentes, todas a la vista, una elegida.
 * SSOT: reference/03-ui/layout-y-componentes.md §3 (botones contextuales de `Card`).
 *
 * Desde la fase 6 de plan/14-fluxus-web.md es el `Segmented` de Fluxus con `options`.
 *
 * Es el patrón de `ThemeToggle` (`molecules/theme-toggle`), generalizado: botones de
 * alternancia con `aria-pressed` dentro de un `role="group"` con nombre, y no un grupo de
 * radios. Con `aria-pressed` el tabulador recorre las opciones y cualquiera se pulsa con
 * Intro o espacio; un grupo de radios saca del tabulador las no elegidas y obliga a las
 * flechas, que es maquinaria de más para dos o tres botones en una fila.
 *
 * Sirve para cambiar CÓMO se ve algo (una vista, un intervalo, un filtro), no para hacer
 * algo con ello: para eso está `Button`. Si hay más de cuatro opciones, es un `<select>`.
 *
 * El texto va siempre; el icono, si lo hay, lo acompaña. Sin tooltips: lo que se puede leer
 * no hace falta explicarlo al pasar el ratón (`icon` solo no está permitido a propósito).
 */

import type { IconComponent } from '@/components/atoms/icon';
import { Segmented } from '@fluxus-ui/ui/react';
import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconComponent;
}

export interface SegmentedControlProps<T extends string> {
  /** El nombre del grupo, para el lector de pantalla: «Vista», «Periodo». */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Las opciones se reparten el ancho y su texto parte línea: para pocas opciones largas en poco espacio. */
  wrap?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  wrap,
  className,
}: SegmentedControlProps<T>) {
  return (
    <Segmented
      label={label}
      value={value}
      onChange={onChange}
      wrap={wrap}
      options={options.map(({ value: option, label: text, icon: Icon }) => ({
        value: option,
        label: text,
        icon: Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : undefined,
      }))}
      // El carril hundido y la marca blanca de ALBA: dentro de una tarjeta blanca la de Fluxus no se ve.
      className={cn(
        'border-border-muted bg-surface-sunken rounded-control [&_[data-fx-indicator]]:bg-surface-base [&_[data-fx-indicator]]:elevation-resting border p-0.5',
        // Con `wrap` las opciones se reparten el ancho: en un bloque que se encoge partirían cada palabra.
        wrap ? 'block w-full' : 'inline-block',
        className
      )}
    />
  );
}
