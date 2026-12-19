import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ApiError } from '../api';
import { saveAnswers, type Answer } from './examApi';

/** El texto se guarda al dejar de escribir; lo elegido, al instante (como `AttemptPlayer` de la web). */
const TEXT_DELAY_MS = 800;
/** Mientras quede algo sin guardar, se reintenta cada tanto. */
const RETRY_MS = 15_000;

export type SaveState = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

/**
 * La cola de respuestas de un intento: un envío a la vez, lo que entra mientras viaja sale después,
 * y sin red se reintenta al volver la app al frente y cada 15 s. Un 410 es que el servidor ya lo
 * cerró por tiempo: `onExpired`.
 */
export function useAutosave(attemptId: string, onExpired: () => void) {
  const pending = useRef(new Map<string, Answer>());
  const running = useRef<Promise<boolean> | null>(null);
  const closed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [state, setState] = useState<SaveState>('idle');
  const expired = useRef(onExpired);
  useEffect(() => {
    expired.current = onExpired;
  }, [onExpired]);

  const send = useCallback(async (): Promise<boolean> => {
    setState('saving');
    const batch = Object.fromEntries(pending.current);
    try {
      await saveAnswers(attemptId, batch);
    } catch (error) {
      if (error instanceof ApiError && error.status === 410) {
        closed.current = true;
        expired.current();
        return false;
      }
      setState(error instanceof ApiError && error.status === 0 ? 'offline' : 'error');
      return false;
    }
    // Solo sale de la cola lo que se mandó tal cual; lo cambiado mientras viajaba sigue.
    for (const [code, value] of Object.entries(batch)) {
      if (pending.current.get(code) === value) pending.current.delete(code);
    }
    setState(pending.current.size > 0 ? 'saving' : 'saved');
    return true;
  }, [attemptId]);

  /** Manda lo que haya, un envío a la vez; `true` si no queda nada por guardar. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    while (!closed.current && pending.current.size > 0) {
      if (running.current) {
        await running.current;
        continue;
      }
      const run = send().finally(() => {
        running.current = null;
      });
      running.current = run;
      if (!(await run)) return false;
    }
    return !closed.current;
  }, [send]);

  const set = useCallback(
    (code: string, value: Answer, debounce = false) => {
      pending.current.set(code, value);
      if (timer.current) clearTimeout(timer.current);
      if (debounce) {
        setState('saving');
        timer.current = setTimeout(() => void flush(), TEXT_DELAY_MS);
      } else {
        void flush();
      }
    },
    [flush]
  );

  useEffect(() => {
    const retry = setInterval(() => {
      if (pending.current.size > 0) void flush();
    }, RETRY_MS);
    const app = AppState.addEventListener('change', (next) => {
      if (next === 'active' && pending.current.size > 0) void flush();
    });
    return () => {
      clearInterval(retry);
      app.remove();
      // Al salir de la pantalla, lo último escrito no se pierde.
      void flush();
    };
  }, [flush]);

  return {
    state,
    set,
    flush,
    hasPending: () => pending.current.size > 0,
    close: () => (closed.current = true),
  };
}
