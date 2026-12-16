/**
 * GET /api/documents?personId= — la lista (15/12, para la app).
 * POST /api/documents — confirmar lo subido y dejarlo en la ficha (`{ personId, mediaAssetId,
 * kind, name }`) (14/12). La persona misma o `people.manage`. SSOT: reference/02-api/endpoints.md.
 */
import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { APIError } from '@/lib/core/errors';
import { documentActor } from '@/lib/http/document-access';
import { addPersonDocument, listPersonDocuments } from '@/features/people/server/documents.service';
import { DOCUMENT_KINDS } from '@/features/people/document-kinds';

const schema = z.object({
  personId: z.string().min(1).max(64),
  mediaAssetId: z.string().min(1).max(64),
  kind: z.enum(DOCUMENT_KINDS),
  name: z.string().trim().min(1).max(80),
});
type Input = z.infer<typeof schema>;

/** GET `?personId=`: la lista, para la app (15/12); la web la pinta en el servidor. */
export const GET = apiHandler()(async (req) => {
  const personId = req.nextUrl.searchParams.get('personId') ?? '';
  if (!personId) throw new APIError('Falta personId', 'VALIDATION_ERROR');
  const { institutionId } = await documentActor(personId, { read: true });
  return listPersonDocuments({ institutionId, personId });
});

export const POST = apiHandler<Input>({ schema })(async (_req, _ctx, input) => {
  const who = await documentActor(input.personId);
  return addPersonDocument({ ...who, ...input });
});
