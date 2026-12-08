'use client';

/**
 * Entrada de las burbujas del chat (5/11): lo que ya estaba al abrir aparece quieto; lo que
 * llega después entra desde su lado. Desde la fase 6 de plan/14-fluxus-web.md es `staggerIn` de
 * Fluxus, que con movimiento reducido no anima.
 */

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { staggerIn } from '@fluxus-ui/core/base';
import { cn } from '@/lib/utils';

const OpenedContext = createContext<{ current: boolean }>({ current: false });

export function ThreadList({ className, children }: { className?: string; children: ReactNode }) {
  const opened = useRef(false);
  useEffect(() => {
    opened.current = true;
  }, []);
  return (
    <OpenedContext.Provider value={opened}>
      <ol className={className}>{children}</ol>
    </OpenedContext.Provider>
  );
}

export function ThreadItem({
  inbound,
  className,
  children,
}: {
  inbound: boolean;
  className?: string;
  children: ReactNode;
}) {
  const opened = useContext(OpenedContext);
  const [isNew] = useState(() => opened.current);
  const item = useRef<HTMLLIElement>(null);
  // Antes de pintar: sin esto la burbuja se ve un fotograma en su sitio y luego salta.
  useLayoutEffect(() => {
    if (isNew && item.current) void staggerIn([item.current], { fromY: 16, fromScale: 0.96 });
  }, [isNew]);
  return (
    <li
      ref={item}
      className={cn(inbound ? 'origin-bottom-left' : 'origin-bottom-right', className)}
    >
      {children}
    </li>
  );
}
