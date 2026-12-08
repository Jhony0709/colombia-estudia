'use client';

/**
 * El diálogo modal de la plataforma: uno solo (25/9, Jhonny: «debe ser un único componente
 * dialog general»).
 * SSOT: reference/03-ui/layout-y-componentes.md §3 (Dialog).
 *
 * Hasta hoy había siete diálogos montados a mano sobre Radix, cada uno con su fondo, su
 * radio y su animación —y solo dos con el desenfoque y el motion que se decidieron el 23/9
 * para «Cerrar sesión». Aquí queda lo que todos comparten y ninguno tiene que recordar.
 *
 * Es el `Dialog` de Fluxus (plan/14-fluxus-web.md, fase 4) sobre un `<dialog>` nativo: foco dentro
 * al abrir y de vuelta al cerrar, Escape cierra, el resto de la página queda inerte; título,
 * descripción (`aria-describedby`), cuerpo que desplaza por dentro si no cabe y acciones a la
 * derecha con la principal al final.
 *
 * `locked` impide cerrarlo (Escape, clic fuera) mientras hay una petición en vuelo: cerrar a
 * medias un envío deja al usuario sin saber si pasó. `scroll` es para cuerpos largos (la
 * accesibilidad de un vídeo): el panel se limita a la ventana y desplaza por dentro.
 *
 * No es `Sheet` (una hoja lateral para leer o rellenar sin perder la pantalla) ni el cajón
 * de navegación del teléfono: esos siguen siendo suyos.
 */

import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Dialog as FxDialog } from '@fluxus-ui/ui/react';

export type DialogSize = 'sm' | 'md' | 'lg';

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Lo que el lector de pantalla dice tras el título. Opcional: sin ella no se anuncia nada más. */
  description?: ReactNode;
  children?: ReactNode;
  /** La fila de botones, ya con sus `DialogClose` donde toque. */
  actions?: ReactNode;
  size?: DialogSize;
  /** Con `true` el diálogo no se cierra desde fuera (Escape, clic en el fondo). */
  locked?: boolean;
  /** Cuerpo largo: ya lo hace siempre el de Fluxus; se queda para no tocar a quien lo pasa. */
  scroll?: boolean;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  actions,
  size = 'md',
  locked = false,
}: DialogProps) {
  const hasBody = Children.toArray(children).length > 0;
  const hasActions = Children.toArray(actions).length > 0;
  // En `body`, como el portal de Radix: dentro del árbol hereda márgenes (`space-y-*`) y estilos de quien lo monta.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);
  if (!host) return null;

  return createPortal(
    <FxDialog
      open={open}
      onOpenChange={(next) => !locked && onOpenChange(next)}
      dismissible={!locked}
      title={title}
      description={description ?? undefined}
      size={size}
      actions={hasActions ? actions : undefined}
    >
      {hasBody ? <div className="space-y-4">{children}</div> : undefined}
    </FxDialog>,
    host
  );
}

/** El botón que cierra: Fluxus cierra con `data-fx-close`. */
export function DialogClose({ children }: { children: ReactNode }) {
  return isValidElement(children) ? (
    cloneElement(children as ReactElement<Record<string, unknown>>, { 'data-fx-close': '' })
  ) : (
    <>{children}</>
  );
}
