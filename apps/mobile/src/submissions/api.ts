import { request } from '../api';

export type SubmissionStatus = 'SUBMITTED' | 'RETURNED' | 'APPROVED';

// Lo que la app pinta de `SubmissionRow` (apps/web/features/cohorts/server/submissions.service.ts).
export interface SubmissionRow {
  id: string;
  status: SubmissionStatus;
  studentName: string;
  cohortId: string;
  cohortCode: string;
  lessonTitle: string;
  moduleName: string;
  hasFile: boolean;
  submittedAt: string;
  reviewedAt: string | null;
  reviewerName: string | null;
}

export interface SubmissionDetail extends SubmissionRow {
  text: string | null;
  answers: { prompt: string; answer: string }[];
  file: { name: string; url: string } | null;
  feedback: string | null;
  activityInstructions: string | null;
}

export const listSubmissions = (status: SubmissionStatus) =>
  request<SubmissionRow[]>(`/api/cohorts/submissions?estado=${status}`);

export const getSubmission = (cohortId: string, id: string) =>
  request<SubmissionDetail>(`/api/cohorts/${cohortId}/submissions/${id}`);

/** Devolver exige comentario: el servidor lo rechaza sin él. */
export const reviewSubmission = (
  cohortId: string,
  id: string,
  decision: 'APPROVED' | 'RETURNED',
  feedback?: string
) =>
  request<unknown>(`/api/cohorts/${cohortId}/submissions/${id}`, {
    method: 'PATCH',
    body: { decision, ...(feedback ? { feedback } : {}) },
  });
