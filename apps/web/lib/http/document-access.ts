/**
 * Quién puede tocar los documentos de una persona (14/12): ella misma y `people.manage`. Desde el
 * 15/12 su acudiente los ve (una matrícula suya en `progress.read.ward`), sin subir ni borrar: el
 * área de familia es de solo lectura. Lo comparten las rutas de `/api/documents`.
 */

import 'server-only';

import { getRequestContext } from '@/lib/authz/request-context';
import { createTenantClient } from '@/lib/db/tenant';
import { APIError } from '@/lib/core/errors';

export async function documentActor(personId: string, { read = false }: { read?: boolean } = {}) {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  const who = { institutionId: ctx.institution.id, actorId: ctx.person.id };
  if (ctx.person.id === personId) return who;
  if ((ctx.capabilities.get('people.manage')?.length ?? 0) > 0) return who;

  // El acudiente: el alcance dice qué matrículas mira; la persona tiene que ser de una de ellas.
  const wards = (ctx.capabilities.get('progress.read.ward') ?? []).flatMap((s) =>
    'enrollmentId' in s ? [s.enrollmentId] : []
  );
  if (read && wards.length > 0) {
    const ward = await createTenantClient(ctx.institution.id).enrollment.count({
      where: { id: { in: wards }, studentId: personId },
    });
    if (ward > 0) return who;
  }
  throw new APIError('Missing capability: people.manage', 'INSUFFICIENT_CAPABILITY');
}
