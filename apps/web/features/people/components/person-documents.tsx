'use client';

/**
 * «Mis documentos» (14/12): la lista y el formulario para subir. Lo usan la persona en
 * `/aprender/documentos` y el equipo en su ficha (`/personas/[personId]`): mismas rutas.
 */

import { useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FileText, Trash2, Upload } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { Label } from '@/components/atoms/label';
import { FormField, FormInput, FormSelect } from '@/components/atoms/form-field';
import { Dialog, DialogClose } from '@/components/organisms/dialog';
import { useToast } from '@/components/organisms/toaster';
import { apiErrorText } from '@/lib/http/api-error-text';
import type { PersonDocumentView } from '../server/documents.service';
import { DOCUMENT_KINDS as KINDS, type DocumentKind } from '../document-kinds';

const ACCEPT = 'application/pdf,image/png,image/jpeg';

/** La fecha llega formateada del servidor: `Intl` no da lo mismo en Node y en el navegador. */
type DocumentRow = PersonDocumentView & { createdLabel: string };

export function PersonDocuments({
  personId,
  documents,
  audience,
}: {
  personId: string;
  documents: DocumentRow[];
  /** `self`: la persona; `team`: el equipo en su ficha; `ward`: su acudiente, que solo los ve (15/12). */
  audience: 'self' | 'team' | 'ward';
}) {
  const t = useTranslations('documents');
  const router = useRouter();
  const { toast } = useToast();
  const fileId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<DocumentKind>('GRADE_CERTIFICATE');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<DocumentRow | null>(null);
  const readOnly = audience === 'ward';

  const json = { 'Content-Type': 'application/json' };

  const upload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const ticketRes = await fetch('/api/documents/upload', {
        method: 'POST',
        headers: json,
        body: JSON.stringify({ personId, mimeType: file.type, sizeBytes: file.size }),
      });
      const ticket = (await ticketRes.json().catch(() => null)) as {
        data?: { mediaAssetId: string; signedUrl: string };
      } | null;
      if (!ticketRes.ok || !ticket?.data) {
        setError(apiErrorText(ticket, t('error')));
        return;
      }
      const put = await fetch(ticket.data.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type, 'x-upsert': 'false' },
        body: file,
      });
      if (!put.ok) {
        setError(t('error'));
        return;
      }
      const saved = await fetch('/api/documents', {
        method: 'POST',
        headers: json,
        body: JSON.stringify({
          personId,
          mediaAssetId: ticket.data.mediaAssetId,
          kind,
          name: name.trim(),
        }),
      });
      if (!saved.ok) {
        setError(apiErrorText(await saved.json().catch(() => null), t('error')));
        return;
      }
      toast({ severity: 'success', title: t('uploaded', { name: name.trim() }), key: 'document' });
      setFile(null);
      setName('');
      if (fileInput.current) fileInput.current.value = '';
      router.refresh();
    } catch {
      setError(t('error'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/documents/${deleting.id}`, { method: 'DELETE' });
      if (!res.ok) {
        toast({
          severity: 'error',
          title: apiErrorText(await res.json().catch(() => null), t('deleteError')),
          key: 'document',
        });
        return;
      }
      toast({ severity: 'success', title: t('deleted'), key: 'document' });
      setDeleting(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {documents.length === 0 ? (
        <p className="type-body text-text-muted m-0">{t(`empty.${audience}`)}</p>
      ) : (
        <ul aria-label={t('listLabel')} className="m-0 list-none space-y-2 p-0">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="border-border-muted rounded-control flex flex-wrap items-center justify-between gap-3 border px-4 py-3"
            >
              <span className="flex min-w-0 items-start gap-2">
                <FileText aria-hidden className="text-text-muted mt-0.5 size-4 shrink-0" />
                <span className="min-w-0">
                  <a
                    href={`/api/documents/${doc.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="type-body-emphasis text-text-link underline underline-offset-4"
                  >
                    {doc.name}
                    <span className="sr-only"> {t('opensNewTab')}</span>
                  </a>
                  <span className="type-caption text-text-muted block">
                    {t(`kind.${doc.kind}`)} · {doc.createdLabel}
                    {doc.uploadedBy ? ` · ${t('uploadedBy', { name: doc.uploadedBy })}` : ''}
                  </span>
                </span>
              </span>
              {!readOnly && (
                <Button
                  type="button"
                  variant="quiet"
                  aria-label={t('deleteLabel', { name: doc.name })}
                  onClick={() => setDeleting(doc)}
                >
                  <Trash2 aria-hidden className="size-4" />
                  {t('delete')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!readOnly && (
        <form onSubmit={(e) => void upload(e)} className="space-y-4" aria-label={t('formLabel')}>
          <div className="space-y-1.5">
            <Label htmlFor={fileId}>{t('file')}</Label>
            <input
              ref={fileInput}
              id={fileId}
              type="file"
              name="file"
              accept={ACCEPT}
              disabled={busy}
              aria-describedby={`${fileId}-hint`}
              onChange={(e) => {
                const picked = e.target.files?.[0] ?? null;
                setFile(picked);
                if (picked && !name) setName(picked.name.replace(/\.[^.]+$/, '').slice(0, 80));
              }}
              className="type-body text-text block w-full"
            />
            <p id={`${fileId}-hint`} className="type-caption text-text-muted m-0">
              {t('fileHint')}
            </p>
          </div>
          <FormField label={t('kindLabel')} name="kind">
            <FormSelect
              name="kind"
              value={kind}
              disabled={busy}
              onChange={(e) => setKind(e.target.value as DocumentKind)}
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`kind.${k}`)}
                </option>
              ))}
            </FormSelect>
          </FormField>
          <FormField label={t('name')} name="name" required>
            <FormInput
              name="name"
              autoComplete="off"
              value={name}
              maxLength={80}
              disabled={busy}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>
          {error && (
            <p role="alert" className="type-caption text-status-error-base m-0">
              {error}
            </p>
          )}
          <Button type="submit" loading={busy} disabled={!file || !name.trim()}>
            <Upload aria-hidden className="size-4" />
            {t('upload')}
          </Button>
        </form>
      )}

      {!readOnly && (
        <Dialog
          open={deleting !== null}
          onOpenChange={(next) => !next && setDeleting(null)}
          locked={busy}
          size="sm"
          title={t('deleteTitle', { name: deleting?.name ?? '' })}
          description={t('deleteConfirm')}
          actions={
            <>
              <DialogClose>
                <Button type="button" variant="secondary" disabled={busy}>
                  {t('cancel')}
                </Button>
              </DialogClose>
              <Button type="button" loading={busy} onClick={() => void remove()}>
                {t('deleteConfirmButton')}
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}
