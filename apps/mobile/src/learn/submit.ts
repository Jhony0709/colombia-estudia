import { fetch as expoFetch } from 'expo/fetch';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { PDFDocument } from 'pdf-lib';
import { request } from '../api';

// Espejo de apps/web/lib/media/limits.ts (SUBMISSION) y del formulario de la web.
export const MAX_BYTES = 50 * 1024 * 1024;
export const MAX_PHOTOS = 10;
/** Una foto del teléfono pasa a JPEG de este lado mayor: pesa poco y la letra se lee. */
const EDGE = 2000;
/** Ancho de una hoja A4 en puntos; el alto sale de la foto (apps/web/lib/media/photos-to-pdf.ts). */
const A4_WIDTH = 595;

/** Lo que eligió el estudiante: fotos, o un PDF. */
export type Picked =
  | { kind: 'photo'; uri: string; width: number; height: number }
  | { kind: 'pdf'; uri: string; name: string; size: number };

/** Lo que se sube: bytes hechos aquí (fotos) o el archivo tal cual (un PDF). */
export type Upload =
  | { kind: 'bytes'; bytes: Uint8Array; mimeType: 'image/jpeg' | 'application/pdf' }
  | { kind: 'file'; uri: string; name: string; size: number; mimeType: 'application/pdf' };

export interface SubmissionView {
  id: string;
  status: 'SUBMITTED' | 'RETURNED' | 'APPROVED';
  text: string | null;
  answers: { prompt: string; answer: string }[];
  file: { name: string; url: string } | null;
  feedback: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface Content {
  text?: string;
  answers?: string[];
}

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

async function toJpeg(photo: Extract<Picked, { kind: 'photo' }>): Promise<string> {
  const context = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > EDGE) {
    context.resize(photo.width >= photo.height ? { width: EDGE } : { height: EDGE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error('jpeg');
  return saved.base64;
}

/** Una foto, un JPEG; varias, un PDF con una hoja cada una; un PDF, tal cual. */
export async function prepare(picked: Picked[]): Promise<Upload> {
  const first = picked[0];
  if (first?.kind === 'pdf') {
    return {
      kind: 'file',
      uri: first.uri,
      name: first.name,
      size: first.size,
      mimeType: 'application/pdf',
    };
  }
  const photos = picked.filter((p): p is Extract<Picked, { kind: 'photo' }> => p.kind === 'photo');
  const jpegs = await Promise.all(photos.map(toJpeg));
  const [only] = jpegs;
  if (only !== undefined && jpegs.length === 1) {
    return { kind: 'bytes', bytes: bytesOf(only), mimeType: 'image/jpeg' };
  }
  const pdf = await PDFDocument.create();
  for (const jpeg of jpegs) {
    const image = await pdf.embedJpg(jpeg);
    const height = (image.height / image.width) * A4_WIDTH;
    pdf.addPage([A4_WIDTH, height]).drawImage(image, { x: 0, y: 0, width: A4_WIDTH, height });
  }
  return { kind: 'bytes', bytes: await pdf.save(), mimeType: 'application/pdf' };
}

export const sizeOf = (upload: Upload) =>
  upload.kind === 'bytes' ? upload.bytes.byteLength : upload.size;

/** Sube el archivo a la URL firmada de Storage (`requestUpload` de la web). */
export async function putFile(signedUrl: string, file: Upload): Promise<void> {
  let ok: boolean;
  if (file.kind === 'bytes') {
    const res = await expoFetch(signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.mimeType, 'x-upsert': 'false' },
      body: file.bytes.slice().buffer,
    });
    ok = res.ok;
  } else {
    // El archivo del selector va por multipart: el teléfono lo lee del disco.
    const form = new FormData();
    form.append('', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
    const res = await fetch(signedUrl, {
      method: 'PUT',
      headers: { 'x-upsert': 'false' },
      body: form,
    });
    ok = res.ok;
  }
  if (!ok) throw new Error('upload');
}

/** Pide sitio, sube y confirma (los tres viajes de la web). Devuelve el `MediaAsset`. */
export async function upload(file: Upload): Promise<string> {
  const ticket = await request<{ mediaAssetId: string; signedUrl: string }>('/api/media/upload', {
    method: 'POST',
    body: { kind: 'SUBMISSION', mimeType: file.mimeType, sizeBytes: sizeOf(file) },
  });
  await putFile(ticket.signedUrl, file);
  await request<unknown>(`/api/media/${ticket.mediaAssetId}/confirm`, { method: 'POST', body: {} });
  return ticket.mediaAssetId;
}

const submit = (assignmentId: string, body: object) =>
  request<SubmissionView | { valid: true }>(`/api/learn/lessons/${assignmentId}/submission`, {
    method: 'POST',
    body,
  });

/** Valida sin guardar: nada se sube si la entrega no va a pasar (29/11). */
export const check = (assignmentId: string, content: Content, withFile: boolean) =>
  submit(assignmentId, { ...content, dryRun: true, withFile });

export const send = (assignmentId: string, content: Content, fileAssetId: string | null) =>
  submit(assignmentId, { ...content, fileAssetId }) as Promise<SubmissionView>;
