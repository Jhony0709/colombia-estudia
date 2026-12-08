/**
 * Los iconos de ALBA sobre `@fluxus-ui/icons` (fase 6 de plan/14-fluxus-web.md).
 *
 * Cada export lleva el nombre que tenía en lucide, para que cambiar de librería sea cambiar la
 * ruta del import y nada más. Son el icono de Fluxus quieto (`partsMarkup`), sin su motor: un
 * componente de servidor no manda JavaScript por un icono, igual que con lucide, y ALBA ya cambia
 * de icono a mano donde hace falta (abrir/cerrar, ver/ocultar).
 *
 * Decorativos (`aria-hidden`), como los de lucide: el nombre lo da el texto.
 */

import type { ComponentType, SVGProps } from 'react';
import { partsMarkup, type IconDef } from '@fluxus-ui/icons';

export type IconProps = Omit<
  SVGProps<SVGSVGElement>,
  'ref' | 'children' | 'dangerouslySetInnerHTML'
>;
/** Lo que antes era `LucideIcon`: un icono que se pasa como componente (también los de lucide que quedan en el área del estudiante). */
export type IconComponent = ComponentType<IconProps>;

/** `turn`: el chevrón de Fluxus mira abajo; a izquierda y derecha se gira (`globals.css`). */
export function make(name: string, def: IconDef, state?: string, turn?: 'left' | 'right') {
  const markup = { __html: partsMarkup(def, state) };
  function AlbaIcon({ className, ...props }: IconProps) {
    return (
      <svg
        className={['fx-i', turn && `alba-i-${turn}`, className].filter(Boolean).join(' ')}
        data-fx-icon={def.name}
        viewBox="0 0 16 16"
        width="1em"
        height="1em"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
        dangerouslySetInnerHTML={markup}
      />
    );
  }
  AlbaIcon.displayName = name;
  return AlbaIcon;
}
