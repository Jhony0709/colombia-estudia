'use client';

/**
 * Parallax de lo decorativo, nunca de texto (5/10): el elemento se desplaza `distance` px
 * mientras su sección cruza la pantalla. Rango pequeño (±40 px). Solo en escritorio con ratón y
 * sin movimiento reducido; en el teléfono no hay. Desde la fase 6 (sin `motion`) se calcula en un
 * `requestAnimationFrame` por scroll, no en el compositor: es un `transform` de un solo elemento.
 */

import { useEffect, useRef, type ReactNode } from 'react';
import { onScrollProgress } from './animate';
import { cn } from '@/lib/utils';
import { canParallax } from './env';

export function Parallax({
  children,
  distance,
  decorative = true,
  className,
}: {
  children: ReactNode;
  /** px al terminar de cruzar; negativo sube. */
  distance: number;
  /** `false` si dentro hay contenido con nombre (la foto del hero y su `alt`). */
  decorative?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canParallax()) return;
    const section = el.closest('section') ?? el;
    // De `start start` a `end start`: del borde de arriba de la sección arriba de la pantalla a su borde de abajo.
    const stop = onScrollProgress(
      section,
      (rect) => -rect.top / rect.height,
      (progress) => {
        el.style.transform = `translateY(${progress * distance}px)`;
      }
    );
    return () => {
      stop();
      el.style.transform = '';
    };
  }, [distance]);

  return (
    <div ref={ref} aria-hidden={decorative || undefined} className={cn(className)}>
      {children}
    </div>
  );
}
