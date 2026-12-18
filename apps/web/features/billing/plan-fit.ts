/**
 * Fechas de un plan y plan hasta el grado (18/12, Kris): cuántas cuotas caben antes de la fecha
 * de grado y qué componentes abre cada una. SSOT: reference/04-business-logic/acceso-y-cartera.md §3.
 *
 * Sin imports a propósito: lo usan `billing.service` y el formulario del plan.
 */

export type Periodicity = 'MONTHLY' | 'BIWEEKLY' | 'WEEKLY';

export const PERIODICITIES: readonly Periodicity[] = ['MONTHLY', 'BIWEEKLY', 'WEEKLY'];

/** El tope de cuotas de un plan (`POST /api/billing/plans`). */
export const MAX_INSTALLMENTS = 36;

/** Fechas de vencimiento desde la primera, sumando un periodo cada vez (en UTC, `@db.Date`). */
export function scheduleDates(first: Date, count: number, periodicity: Periodicity): Date[] {
  const out: Date[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate()));
    if (periodicity === 'MONTHLY') d.setUTCMonth(d.getUTCMonth() + i);
    else d.setUTCDate(d.getUTCDate() + i * (periodicity === 'BIWEEKLY' ? 14 : 7));
    out.push(d);
  }
  return out;
}

/** Cuántas cuotas desde `first` vencen a más tardar el `deadline`. */
export function installmentsUntil(first: Date, deadline: Date, periodicity: Periodicity): number {
  return scheduleDates(first, MAX_INSTALLMENTS, periodicity).filter((d) => d <= deadline).length;
}

export interface GraduationFit {
  /** Las cuotas del plan: las que caben, y no más que componentes si la ruta los tiene. */
  count: number;
  /** El vencimiento de la última; nulo si no cabe ninguna. */
  lastDueOn: Date | null;
}

/** El plan que termina antes del grado con esta periodicidad. */
export function graduationFit(
  first: Date,
  deadline: Date,
  periodicity: Periodicity,
  stageCount: number
): GraduationFit {
  const fits = installmentsUntil(first, deadline, periodicity);
  const count = stageCount > 0 ? Math.min(fits, stageCount) : fits;
  return {
    count,
    lastDueOn: count > 0 ? (scheduleDates(first, count, periodicity)[count - 1] ?? null) : null,
  };
}

/** Reparte los componentes en orden entre `count` cuotas; si no da exacto, las primeras abren uno más. */
export function spreadStages(stageIds: readonly string[], count: number): Record<string, number> {
  if (count <= 0) return {};
  const base = Math.floor(stageIds.length / count);
  const extra = stageIds.length % count;
  const map: Record<string, number> = {};
  let next = 0;
  for (let installment = 1; installment <= count; installment++) {
    const size = base + (installment <= extra ? 1 : 0);
    for (const id of stageIds.slice(next, next + size)) map[id] = installment;
    next += size;
  }
  return map;
}

/** `YYYY-MM-DD` → la fecha en UTC; nulo si no es una fecha. */
export function parseDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}
