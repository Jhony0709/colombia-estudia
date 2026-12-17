/**
 * Entrada al bachillerato por último grado aprobado (17/12, Jhonny): empieza en el siguiente;
 * desde 6.º o 7.º ve 10 componentes, desde 8.º 8, desde 9.º o 10.º 6 y desde 11.º 4.
 */

/** Lo que se puede responder: 5 = «5.º o menos»; 10 incluye a quien empezó 11.º sin terminarlo. */
export const APPROVED_GRADES = [5, 6, 7, 8, 9, 10] as const;

export interface EntryRoute {
  /** El grado en el que empieza. */
  startGrade: number;
  /** Cuántos componentes ve. */
  components: number;
  /** Posición del primero que ve: los componentes no tienen grado en el programa. */
  fromComponent: number;
}

const TOTAL = 10;

export function entryRouteOf(lastApprovedGrade: number): EntryRoute {
  const startGrade = Math.min(Math.max(lastApprovedGrade + 1, 6), 11);
  const components = startGrade <= 7 ? 10 : startGrade === 8 ? 8 : startGrade <= 10 ? 6 : 4;
  return { startGrade, components, fromComponent: TOTAL - components + 1 };
}

/** La respuesta del bot («9°», «11° sin graduarme») como último grado aprobado; nulo si no hay número. */
export function approvedGradeOf(answer: string | undefined): number | null {
  const n = Number(/\d+/.exec(answer ?? '')?.[0]);
  if (!Number.isInteger(n) || n < 1) return null;
  return Math.min(Math.max(n, 5), 10);
}
