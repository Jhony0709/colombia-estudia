import { request } from '../api';
import type { LessonGate, Neighbour } from './lessonApi';

// Lo que la app lee de apps/web/features/learn/server/attempt.service.ts (AssessmentForStudent,
// AttemptForStudent). Las fechas llegan en ISO.
export type ReviewPolicy =
  'NONE' | 'SCORE_ONLY' | 'FULL_AFTER_GRADED' | 'FULL_AFTER_DUE' | 'FULL_AFTER_LAST_ATTEMPT';
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED' | 'GRADED';

export interface Score {
  value: number;
  max: number;
  percent: number;
  passed: boolean;
}

export interface AttemptSummary {
  id: string;
  number: number;
  status: AttemptStatus;
  startedAt: string;
  submittedAt: string | null;
  score: Score | null;
}

export interface ExamView {
  gate: LessonGate | null;
  assessment: {
    assignmentId: string;
    title: string;
    moduleName: string;
    kind: 'DIAGNOSTIC' | 'SUBJECT' | 'FINAL';
    subjectName: string | null;
    instructions: string | null;
    instructionsHtml: string | null;
    questionCount: number;
    totalPoints: number;
    timeLimitMinutes: number | null;
    timerExempt: boolean;
    attemptsAllowed: number;
    attemptsUsed: number;
    dueAt: string | null;
    passPercent: number | null;
    reviewPolicy: ReviewPolicy;
    preview: boolean;
  } | null;
  active: { id: string; deadlineAt: string | null } | null;
  attempts: AttemptSummary[];
  cannotStart: 'IN_PROGRESS' | 'NO_ATTEMPTS_LEFT' | 'PAST_DUE' | null;
  blocked: boolean;
  attemptRequest: { id: string; at: string } | null;
  navigation: { previous: Neighbour | null; next: Neighbour | null };
  /** El WhatsApp del negocio, para pedir otra oportunidad. */
  phone: string | null;
}

export type QuestionType = 'single_choice' | 'multiple_choice' | 'true_false' | 'short_text';

export interface Question {
  code: string;
  type: QuestionType;
  text: string;
  textHtml: string;
  options: { code: string; text: string; textHtml: string }[];
  points: number;
  answer: unknown;
  correct: boolean | null;
  pointsAwarded: number | null;
  feedback: string | null;
  feedbackHtml: string | null;
}

export type Outcome = 'PASSED' | 'PASSED_OTHER' | 'RETRY' | 'BLOCKED' | 'PENDING';

export interface AttemptView {
  id: string;
  assignmentId: string;
  number: number;
  status: AttemptStatus;
  title: string;
  instructionsHtml: string | null;
  closingText: string | null;
  timed: boolean;
  deadlineAt: string | null;
  serverNow: string;
  submittedAt: string | null;
  review: 'NONE' | 'SCORE' | 'FULL';
  score: Score | null;
  questions: Question[];
  outcome: Outcome | null;
  attemptsLeft: number;
  preview: boolean;
  activeAttemptId: string | null;
  next: { href: string; title: string | null } | null;
}

/** Lo que se guarda de una pregunta: el código elegido, los marcados o el texto. */
export type Answer = string | string[] | null;

export const getExam = (assignmentId: string) =>
  request<ExamView>(`/api/learn/assessments/${assignmentId}`);

/** Empieza uno o continúa el abierto. */
export const startAttempt = (assignmentId: string) =>
  request<{ attemptId: string; deadlineAt: string | null }>(
    `/api/learn/assessments/${assignmentId}/attempts`,
    { method: 'POST' }
  );

export const getAttempt = (attemptId: string) =>
  request<AttemptView>(`/api/learn/attempts/${attemptId}`);

/** Autosave: idempotente; `null` borra la respuesta. Un intento vencido responde 410. */
export const saveAnswers = (attemptId: string, answers: Record<string, Answer>) =>
  request<{ savedAt: string; deadlineAt: string | null; answered: number }>(
    `/api/learn/attempts/${attemptId}`,
    { method: 'PATCH', body: { answers } }
  );

export const submitAttempt = (attemptId: string) =>
  request<AttemptView>(`/api/learn/attempts/${attemptId}/submit`, { method: 'POST' });

/** Perdió con todos los intentos: deja la solicitud de otra oportunidad (5/11). */
export const requestAnotherChance = (assignmentId: string) =>
  request<{ requestId: string; requestedAt: string }>(
    `/api/learn/assessments/${assignmentId}/request`,
    { method: 'POST' }
  );

/** Respondida: algo elegido o escrito. */
export function isAnswered(answer: unknown): boolean {
  if (Array.isArray(answer)) return answer.length > 0;
  return typeof answer === 'string' && answer.trim() !== '';
}
