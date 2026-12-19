import { copy } from '../copy';
import type { CohortGate } from './api';
import type { LessonGate } from './lessonApi';
import { longDate } from './format';

const t = copy.learn;

/** El texto de cada `gate` de la cohorte (`learn.gate.*` de es-CO.json). */
export function gateText(gate: CohortGate): { title: string; body: string } {
  switch (gate.kind) {
    case 'NOT_STARTED_YET':
      return {
        title: t.gate.NOT_STARTED_YET.title,
        body: t.gate.NOT_STARTED_YET.body(longDate(gate.startsOn)),
      };
    case 'ACCESS_EXPIRED':
      return {
        title: t.gate.ACCESS_EXPIRED.title,
        body: t.gate.ACCESS_EXPIRED.body(longDate(gate.accessUntil)),
      };
    default:
      return t.gate[gate.kind];
  }
}

/** El texto de un `gate` de tema o de examen (`LessonGate`): lo que dice la pantalla en vez del contenido. */
export function lessonGateText(gate: LessonGate): { title: string; body?: string } {
  const l = copy.learn.lesson;
  switch (gate.kind) {
    case 'COHORT':
      return gateText(gate.cohort);
    case 'NOT_ASSIGNED':
      return { title: l.gate.NOT_ASSIGNED };
    case 'BLOCKED':
      return { title: l.gate.BLOCKED, body: t.blockedBy(gate.blockedBy) };
    default:
      return l.gate[gate.kind];
  }
}
