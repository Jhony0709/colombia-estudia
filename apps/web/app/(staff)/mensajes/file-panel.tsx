'use client';

/**
 * La ficha de un chat, en su sitio según el ancho (6/12): al lado del hilo desde `xl`; por
 * debajo, en una hoja que se abre con «Ver ficha», para que el teléfono muestre el chat y no lo
 * que hay encima. El contenido se pinta una sola vez, donde toque.
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { UserRound } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { Sheet } from '@/components/organisms/sheet';
import { cn } from '@/lib/utils';

const WIDE = '(min-width: 1280px)';

const Ctx = createContext<{ open: boolean; setOpen: (open: boolean) => void } | null>(null);

export function FilePanelProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <Ctx.Provider value={{ open, setOpen }}>{children}</Ctx.Provider>;
}

export function FilePanel({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const panel = useContext(Ctx);
  // El servidor la pinta al lado (oculta por debajo de `xl`): al hidratar se decide.
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  if (wide || !panel) {
    return (
      <aside aria-label={label} className={cn('hidden xl:block', className)}>
        {children}
      </aside>
    );
  }
  return (
    <Sheet open={panel.open} onOpenChange={panel.setOpen} title={label}>
      <div className="space-y-6">{children}</div>
    </Sheet>
  );
}

/** Abre la hoja; `hint` dice qué hay dentro. Solo por debajo de `xl`. */
export function FilePanelButton({ label, hint }: { label: string; hint?: string }) {
  const panel = useContext(Ctx);
  if (!panel) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 xl:hidden">
      <Button type="button" variant="secondary" onClick={() => panel.setOpen(true)}>
        <UserRound aria-hidden className="size-4 shrink-0" />
        {label}
      </Button>
      {hint && <span className="type-caption text-text-muted">{hint}</span>}
    </div>
  );
}
