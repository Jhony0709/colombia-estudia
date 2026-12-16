/**
 * POST /api/documents/upload — URL firmada para subir un documento a la ficha de `personId`
 * (`{ personId, mimeType, sizeBytes }`; PDF, PNG o JPG hasta 20 MB) (14/12). La persona misma o
 * `people.manage`. SSOT: reference/02-api/endpoints.md.
 */
import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { documentActor } from '@/lib/http/document-access';
import { startDocumentUpload } from '@/features/people/server/documents.service';

const schema = z.object({
  personId: z.string().min(1).max(64),
  mimeType: z.string().min(1).max(128),
  sizeBytes: z.number().int().positive(),
});
type Input = z.infer<typeof schema>;

export const POST = apiHandler<Input>({ schema })(async (_req, _ctx, input) => {
  const who = await documentActor(input.personId);
  return startDocumentUpload({ ...who, ...input });
});
