'use client';

/**
 * Sheet: una hoja que entra por la derecha y se apodera de la pantalla.
 * SSOT: reference/03-ui/layout-y-componentes.md §3 (`elevation-modal`: «diálogo y hoja»).
 *
 * Trae CONTENIDO —una vista previa, la ayuda de la pantalla— desde la derecha, sin salir de
 * donde se estaba. Es el `Sheet` de Fluxus (plan/14-fluxus-web.md, fase 4) sobre un `<dialog>`
 * nativo: foco dentro al abrir y de vuelta al cerrar, Escape cierra, el tabulador no se sale.
 *
 * En teléfono ocupa casi todo el ancho: una hoja de 40rem sobre una pantalla de 24 no es una
 * hoja, es la pantalla con un borde.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Sheet as FxSheet } from '@fluxus-ui/ui/react';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Una línea bajo el título, enlazada con `aria-describedby`. */
  description?: string;
  children: ReactNode;
  /** Ancha para contenido que se lee (una vista previa); estrecha para listas y ayudas. */
  size?: 'reading' | 'narrow';
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  size = 'narrow',
}: SheetProps) {
  // En `body`, como el `Dialog`: dentro del árbol heredaría márgenes y estilos de quien lo monta.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);
  if (!host) return null;

  return createPortal(
    <FxSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      closeLabel="Cerrar"
      size={size === 'reading' ? 'lg' : 'md'}
      className={size === 'reading' ? '[inline-size:min(48rem,calc(100vw-3rem))]' : undefined}
    >
      {children}
    </FxSheet>,
    host
  );
}
