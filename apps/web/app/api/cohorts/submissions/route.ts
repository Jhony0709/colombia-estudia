/**
 * GET /api/cohorts/submissions — las entregas de todas las cohortes, para la bandeja de la app.
 * SSOT: reference/02-api/endpoints.md (Cohorts), PRODUCT_DECISIONS.md (29/11).
 */

import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import {
  listSubmissions,
  SUBMISSION_STATUSES,
  type SubmissionStatusFilter,
} from '@/features/cohorts/server/submissions.service';

export const GET = apiHandler({ capability: 'assessment.grade' })(async (req) => {
  const ctx = await getRequestContext();
  const status = req.nextUrl.searchParams.get('estado')?.toUpperCase() ?? '';
  return listSubmissions({
    institutionId: ctx.institution.id,
    cohortId: null,
    // Por defecto, lo que hay que atender.
    status: (SUBMISSION_STATUSES as readonly string[]).includes(status)
      ? (status as SubmissionStatusFilter)
      : 'SUBMITTED',
    lessonId: null,
    limit: 100,
  });
});
