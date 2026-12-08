'use client';

/** El último grado aprobado que eligió la persona en la portada: lo leen el selector y la barra de WhatsApp. */

import { useSyncExternalStore } from 'react';

export const GRADES = [5, 6, 7, 8, 9, 10] as const;
export type Grade = (typeof GRADES)[number];

let current: Grade | null = null;
const listeners = new Set<() => void>();

export function setGrade(grade: Grade | null) {
  current = grade;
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
