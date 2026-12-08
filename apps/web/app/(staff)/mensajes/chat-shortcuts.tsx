'use client';

/**
 * Atajos de teclado de un chat (6/12): J y K cambian de chat, R responde, T lo toma y E lo
 * cierra. Son de una tecla, así que se pueden apagar (WCAG 2.1.4) y no actúan mientras se
 * escribe. T y E pulsan el botón de la pantalla: la acción y sus errores viven en un solo sitio.
 */

import { useEffect, useState } from 'react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

const KEY = 'alba.chat.shortcuts';
const TYPING = 'input, textarea, select, [contenteditable="true"], dialog[open]';

function Key({ children }: { children: string }) {
  return (
    <kbd className="rounded-control border-border-muted bg-surface-sunken text-text border px-1.5 font-mono">
      {children}
    </kbd>
  );
}

export function ChatShortcuts({ prev, next }: { prev: string | null; next: string | null }) {
  const t = useTranslations('messaging.shortcuts');
  const router = useRouter();
  const [on, setOn] = useState(true);

  useEffect(() => {
    try {
      setOn(window.localStorage.getItem(KEY) !== 'off');
    } catch {
      // Sin almacenamiento: encendidos.
    }
  }, []);

  useEffect(() => {
    if (!on) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest?.(TYPING)) {
        // Escape suelta la caja de respuesta: los atajos vuelven a valer.
        if (event.key === 'Escape' && target.id === 'chat-reply') target.blur();
        return;
      }
      const press = (name: string) =>
        document.querySelector<HTMLElement>(`[data-shortcut="${name}"]`)?.click();
      switch (event.key.toLowerCase()) {
        case 'j':
          if (next) router.push(next as Route);
          break;
        case 'k':
          if (prev) router.push(prev as Route);
          break;
        case 'r':
          document.getElementById('chat-reply')?.focus();
          break;
        case 't':
          press('take');
          break;
        case 'e':
          press('close');
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [on, prev, next, router]);

  const toggle = () => {
    setOn(!on);
    try {
      window.localStorage.setItem(KEY, on ? 'off' : 'on');
    } catch {
      // Sin almacenamiento: vale para esta visita.
    }
  };

  return (
    <div className="type-caption text-text-muted hidden flex-wrap items-center gap-x-4 gap-y-2 md:flex">
      {on ? (
        <>
          <span>
            <Key>J</Key> <Key>K</Key> {t('move')}
          </span>
          <span>
            <Key>R</Key> {t('reply')}
          </span>
          <span>
            <Key>T</Key> {t('take')}
          </span>
          <span>
            <Key>E</Key> {t('close')}
          </span>
        </>
      ) : (
        <span>{t('off')}</span>
      )}
      <button
        type="button"
        onClick={toggle}
        className="text-text-link min-h-touch underline underline-offset-4"
      >
        {on ? t('disable') : t('enable')}
      </button>
    </div>
  );
}
