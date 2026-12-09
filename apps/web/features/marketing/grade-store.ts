'use client';

/** El último grado aprobado que eligió la persona en la portada: lo leen el selector y la barra de WhatsApp. */

import { useState, useSyncExternalStore } from 'react';

export const GRADES = [5, 6, 7, 8, 9, 10] as const;
export type Grade = (typeof GRADES)[number];

let current: Grade | null = null;
let picks = 0;
const listeners = new Set<() => void>();

export function setGrade(grade: Grade | null) {
  current = grade;
  if (grade !== null) picks += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useGrade(): Grade | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null
  );
}

/** Alterna `a`/`b` en cada grado elegido tras montar, para reiniciar la animación del botón. */
export function useNudge(): 'a' | 'b' | undefined {
  const count = useSyncExternalStore(
    subscribe,
    () => picks,
    () => 0
  );
  const [seen] = useState(count);
  if (count === seen) return undefined;
  return (count - seen) % 2 === 1 ? 'a' : 'b';
}
