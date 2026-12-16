/**
 * GET /api/documents/[documentId] — abre el documento (redirige a una URL firmada de 10 min; con
 * `?as=url`, la URL en JSON para la app);
 * DELETE — lo borra con su archivo (14/12). La persona dueña o `people.manage`.
 * SSOT: reference/02-api/endpoints.md.
 */
import { NextResponse } from 'next/server';
import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { routeParam } from '@/lib/http/admin-input';
import { success } from '@/lib/http/responses';
import { documentActor } from '@/lib/http/document-access';
import {
  deletePersonDocument,
  documentOwner,
  documentReadUrl,
} from '@/features/people/server/documents.service';

async function authorize(documentId: string, read = false) {
  const ctx = await getRequestContext();
  return documentActor(await documentOwner(ctx.institution.id, documentId), { read });
}

export const GET = apiHandler()(async (req, ctx) => {
  const documentId = await routeParam(ctx.params, 'documentId');
  const { institutionId } = await authorize(documentId, true);
  const url = await documentReadUrl({ institutionId, documentId });
  // `?as=url` (15/12): la app no puede seguir la redirección con su Bearer; abre la URL firmada.
  const res =
    req.nextUrl.searchParams.get('as') === 'url'
      ? success({ url })
      : NextResponse.redirect(url, 302);
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
});

export const DELETE = apiHandler()(async (_req, ctx) => {
  const documentId = await routeParam(ctx.params, 'documentId');
  return deletePersonDocument({ ...(await authorize(documentId)), documentId });
});
