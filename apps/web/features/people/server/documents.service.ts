/**
 * «Mis documentos» (14/12, Cristian): lo que la persona sube a su ficha (documento de identidad,
 * certificado de notas, diploma…) y lo que el equipo sube por ella. La persona ve y borra lo suyo;
 * el equipo con `people.manage`, lo de cualquiera. El archivo es un `MediaAsset` privado que se
 * sube directo a Storage (`requestUpload`) y se comprueba al confirmar (`confirmUpload`).
 */

import 'server-only';

import type { DocumentKind } from '../document-kinds';
import { createTenantClient } from '@/lib/db/tenant';
import { APIError } from '@/lib/core/errors';
import { logger } from '@/lib/observability/logger';
import { createReadUrl, removeObject, removeObjects } from '@/lib/media/storage';
import {
  confirmUpload,
  requestUpload,
  type UploadTicket,
} from '@/features/content/server/media.service';

const MAX_PER_PERSON = 30;

export interface PersonDocumentView {
  id: string;
  kind: DocumentKind;
  name: string;
  createdAt: string;
  /** Quién lo subió si no fue la persona (alguien del equipo o su acudiente); nulo si fue ella. */
  uploadedBy: string | null;
  mimeType: string | null;
}

async function livePerson(institutionId: string, personId: string) {
  const person = await createTenantClient(institutionId).person.findFirst({
    where: { id: personId, anonymizedAt: null },
    select: { id: true },
  });
  if (!person) throw new APIError('Not found', 'NOT_FOUND');
}

export async function listPersonDocuments({
  institutionId,
  personId,
}: {
  institutionId: string;
  personId: string;
}): Promise<PersonDocumentView[]> {
  const rows = await createTenantClient(institutionId).personDocument.findMany({
    where: { personId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      kind: true,
      name: true,
      createdAt: true,
      uploadedById: true,
      uploadedBy: { select: { givenName: true, familyName: true } },
      mediaAsset: { select: { mimeType: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    uploadedBy:
      row.uploadedById !== personId && row.uploadedBy
        ? `${row.uploadedBy.givenName} ${row.uploadedBy.familyName}`.trim()
        : null,
    mimeType: row.mediaAsset.mimeType,
  }));
}

export async function startDocumentUpload({
  institutionId,
  actorId,
  personId,
  mimeType,
  sizeBytes,
}: {
  institutionId: string;
  actorId: string;
  personId: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<UploadTicket> {
  await livePerson(institutionId, personId);
  const count = await createTenantClient(institutionId).personDocument.count({
    where: { personId },
  });
  if (count >= MAX_PER_PERSON) {
    throw new APIError(`Ya hay ${MAX_PER_PERSON} documentos: borra alguno antes`, 'CONFLICT');
  }
  return requestUpload({ institutionId, actorId, kind: 'PERSON_DOCUMENT', mimeType, sizeBytes });
}

/** Confirma lo subido (si no es lo que dijo ser, se borra) y lo deja en la ficha. */
export async function addPersonDocument({
  institutionId,
  actorId,
  personId,
  mediaAssetId,
  kind,
  name,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  personId: string;
  mediaAssetId: string;
  kind: DocumentKind;
  name: string;
  now?: Date;
}): Promise<PersonDocumentView> {
  await livePerson(institutionId, personId);
  await confirmUpload({ institutionId, actorId, mediaAssetId, onlyOwn: true });
  const db = createTenantClient(institutionId);
  const row = await db.personDocument.create({
    data: { institutionId, personId, kind, name, mediaAssetId, uploadedById: actorId },
    select: {
      id: true,
      createdAt: true,
      uploadedBy: { select: { givenName: true, familyName: true } },
      mediaAsset: { select: { mimeType: true } },
    },
  });
  await db.auditLog.create({
    data: {
      institutionId,
      actorId,
      entity: 'person_document',
      entityId: row.id,
      action: 'created',
      after: { personId, kind },
      occurredAt: now,
    },
  });
  return {
    id: row.id,
    kind,
    name,
    createdAt: row.createdAt.toISOString(),
    uploadedBy:
      actorId !== personId && row.uploadedBy
        ? `${row.uploadedBy.givenName} ${row.uploadedBy.familyName}`.trim()
        : null,
    mimeType: row.mediaAsset.mimeType,
  };
}

async function documentOf(institutionId: string, documentId: string) {
  const row = await createTenantClient(institutionId).personDocument.findFirst({
    where: { id: documentId },
    select: {
      id: true,
      personId: true,
      name: true,
      mediaAssetId: true,
      mediaAsset: { select: { providerRef: true, mimeType: true } },
    },
  });
  if (!row) throw new APIError('Not found', 'NOT_FOUND');
  return row;
}

/** De quién es: para decidir en la ruta si quien pide puede verlo o borrarlo. */
export async function documentOwner(institutionId: string, documentId: string): Promise<string> {
  return (await documentOf(institutionId, documentId)).personId;
}

export async function documentReadUrl({
  institutionId,
  documentId,
}: {
  institutionId: string;
  documentId: string;
}): Promise<string> {
  const row = await documentOf(institutionId, documentId);
  // Se abre en otra pestaña: PDF e imagen se ven en el navegador.
  return createReadUrl(row.mediaAsset.providerRef, { asAttachment: false });
}

/** Borra la fila y el archivo enseguida: un documento de identidad no espera al barrido. */
export async function deletePersonDocument({
  institutionId,
  actorId,
  documentId,
  now = new Date(),
}: {
  institutionId: string;
  actorId: string;
  documentId: string;
  now?: Date;
}): Promise<{ deleted: true }> {
  const row = await documentOf(institutionId, documentId);
  const db = createTenantClient(institutionId);
  await db.$transaction(async (tx) => {
    await tx.personDocument.delete({ where: { id: row.id } });
    await tx.auditLog.create({
      data: {
        institutionId,
        actorId,
        entity: 'person_document',
        entityId: row.id,
        action: 'deleted',
        after: { personId: row.personId },
        occurredAt: now,
      },
    });
  });
  try {
    await removeObject(row.mediaAsset.providerRef);
    await db.mediaAsset.delete({ where: { id: row.mediaAssetId } });
  } catch (error: unknown) {
    // Sin la fila, el barrido diario de medios sin uso lo reintenta.
    logger.warn(
      {
        mediaAssetId: row.mediaAssetId,
        err: error instanceof Error ? error.message : String(error),
      },
      'no se pudo quitar del bucket un documento borrado'
    );
  }
  return { deleted: true };
}

/**
 * Al anonimizar (14/12): quita del bucket los archivos de sus documentos y devuelve sus
 * `MediaAsset`, que la anonimización borra con las filas. Si falla, no se anonimiza.
 */
export async function removePersonDocumentFiles(
  institutionId: string,
  personId: string
): Promise<string[]> {
  const rows = await createTenantClient(institutionId).personDocument.findMany({
    where: { personId },
    select: { mediaAssetId: true, mediaAsset: { select: { providerRef: true } } },
  });
  if (rows.length > 0) await removeObjects(rows.map((r) => r.mediaAsset.providerRef));
  return rows.map((r) => r.mediaAssetId);
}
