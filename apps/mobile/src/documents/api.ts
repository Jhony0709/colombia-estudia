import { request } from '../api';
import { putFile, sizeOf, type Upload } from '../learn/submit';

// Espejo de apps/web/features/people/document-kinds.ts y de PERSON_DOCUMENT en lib/media/limits.ts.
export const DOCUMENT_KINDS = ['ID_DOCUMENT', 'GRADE_CERTIFICATE', 'DIPLOMA', 'OTHER'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

/** `PersonDocumentView` de apps/web/features/people/server/documents.service.ts. */
export interface PersonDocument {
  id: string;
  kind: DocumentKind;
  name: string;
  createdAt: string;
  /** Quién lo subió si no fue la persona; nulo si fue ella. */
  uploadedBy: string | null;
  mimeType: string | null;
}

export const listDocuments = (personId: string) =>
  request<PersonDocument[]>(`/api/documents?personId=${encodeURIComponent(personId)}`);

/** La URL firmada (10 min) para abrirlo: la app no sigue la redirección con su sesión. */
export const documentUrl = (id: string) =>
  request<{ url: string }>(`/api/documents/${id}?as=url`).then((r) => r.url);

export const deleteDocument = (id: string) =>
  request<unknown>(`/api/documents/${id}`, { method: 'DELETE' });

/** Los tres viajes de la web: sitio, Storage y guardarlo en la ficha. */
export async function uploadDocument(
  personId: string,
  file: Upload,
  kind: DocumentKind,
  name: string
): Promise<PersonDocument> {
  const ticket = await request<{ mediaAssetId: string; signedUrl: string }>(
    '/api/documents/upload',
    { method: 'POST', body: { personId, mimeType: file.mimeType, sizeBytes: sizeOf(file) } }
  );
  await putFile(ticket.signedUrl, file);
  return request<PersonDocument>('/api/documents', {
    method: 'POST',
    body: { personId, mediaAssetId: ticket.mediaAssetId, kind, name },
  });
}
