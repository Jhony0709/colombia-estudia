'use client';

/**
 * Tooltip: el nombre de un botón que solo enseña un icono, al pasar por encima o al enfocarlo.
 * SSOT: reference/03-ui/layout-y-componentes.md §3.
 *
 * **No sustituye al nombre accesible: lo enseña.** Cada botón de icono sigue llevando su texto
 * en `sr-only`, que es lo que lee el lector de pantalla y lo que se ve en el árbol. El tooltip
 * es para quien ve la pantalla y no sabe qué hace una flecha. Por eso el contenido es
 * `aria-hidden`: si no, el lector diría el nombre dos veces (el del botón y el del tooltip).
 *
 * Es el `Tooltip` de Fluxus (plan/14-fluxus-web.md, fase 4) con `describes={false}`: el texto
 * repite el nombre y queda fuera del lector. Lo abre el ratón y el foco, lo cierra Escape, y no
 * se abre al tocar. Retraso de 300 ms; si otro acaba de cerrarse, sin espera.
 */

import { isValidElement, type ReactNode } from 'react';
import { Tooltip as FxTooltip } from '@fluxus-ui/ui/react';

/** Se queda por compatibilidad: Fluxus no necesita proveedor. */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export interface TooltipProps {
  /** Lo que dice. Es el mismo texto que el `sr-only` del botón. */
  label: string;
  /** Un solo elemento que acepte `ref` y los manejadores de ratón y foco: el botón. */
  children: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
}

export function Tooltip({ label, children, side = 'top' }: TooltipProps) {
  if (!isValidElement(children)) return <>{children}</>;
  return (
    <FxTooltip content={label} placement={side} delay={300} describes={false}>
      {children}
    </FxTooltip>
  );
}
