'use client';

/**
 * «Ver más» (7/12): en una lista, lo básico a la vista y el detalle detrás de un botón. Es el
 * `Disclosure` de Fluxus: un botón con `aria-expanded` y el detalle `hidden` hasta abrirlo; se
 * usa con el teclado y en pantallas táctiles, donde un tooltip no se abre.
 */

import type { ReactNode } from 'react';
import { Disclosure } from '@fluxus-ui/ui/react';

export function SeeMore({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <Disclosure
      summary={label}
      className="type-caption [&_.fx-disclosure\_\_button]:text-text-link [&_.fx-disclosure\_\_button]:min-h-6 [&_.fx-disclosure\_\_button]:w-auto [&_.fx-disclosure\_\_button]:gap-1 [&_.fx-disclosure\_\_button]:font-normal"
    >
      <span className="block space-y-0.5 pt-1">{children}</span>
    </Disclosure>
  );
}
