'use client';

/** Crear, editar y borrar las respuestas rápidas del equipo (14/12). */

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Pencil, Plus, Trash2 } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { FormField, FormInput, FormTextarea } from '@/components/atoms/form-field';
import { Dialog, DialogClose } from '@/components/organisms/dialog';
import { useToast } from '@/components/organisms/toaster';
import { apiErrorText } from '@/lib/http/api-error-text';
import type { SavedReplyView } from '@/features/messaging/server/saved-replies.service';

type Draft = { shortcut: string; title: string; body: string };
const EMPTY: Draft = { shortcut: '', title: '', body: '' };

export function SavedRepliesEditor({ replies }: { replies: SavedReplyView[] }) {
  const t = useTranslations('messaging.savedReplies');
  const router = useRouter();
  const { toast } = useToast();
  // `new` = el formulario de una nueva; un id = editando esa.
  const [editing, setEditing] = useState<string | null>(replies.length === 0 ? 'new' : null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SavedReplyView | null>(null);

  const open = (reply: SavedReplyView | null) => {
    setError(null);
    setDraft(reply ? { shortcut: reply.shortcut, title: reply.title, body: reply.body } : EMPTY);
    setEditing(reply ? reply.id : 'new');
  };

  const request = async (url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: Draft) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        ...(body
          ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
          : {}),
      });
      if (!res.ok) {
        setError(apiErrorText(await res.json().catch(() => null), t('error')));
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError(t('error'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const ok =
      editing === 'new'
        ? await request('/api/saved-replies', 'POST', draft)
        : await request(`/api/saved-replies/${editing}`, 'PATCH', draft);
    if (ok) {
      toast({ severity: 'success', title: t('saved'), key: 'saved-reply' });
      setEditing(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    const ok = await request(`/api/saved-replies/${deleting.id}`, 'DELETE');
    if (ok) {
      toast({ severity: 'success', title: t('deleted'), key: 'saved-reply' });
      setDeleting(null);
    }
  };

  const form = (
    <form onSubmit={(e) => void save(e)} className="space-y-4" aria-label={t('formLabel')}>
      <FormField label={t('shortcut')} name="shortcut" hint={t('shortcutHint')} required>
        <FormInput
          name="shortcut"
          autoComplete="off"
          value={draft.shortcut}
          maxLength={31}
          onChange={(e) => setDraft({ ...draft, shortcut: e.target.value })}
        />
      </FormField>
      <FormField label={t('titleField')} name="title" required>
        <FormInput
          name="title"
          autoComplete="off"
          value={draft.title}
          maxLength={60}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
        />
      </FormField>
      <FormField label={t('body')} name="body" hint={t('bodyHint')} required>
        <FormTextarea
          name="body"
          rows={5}
          value={draft.body}
          maxLength={4000}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        />
      </FormField>
      {error && (
        <p role="alert" className="type-caption text-status-error-base m-0">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>
          {t('save')}
        </Button>
        {replies.length > 0 && (
          <Button type="button" variant="quiet" onClick={() => setEditing(null)}>
            {t('cancel')}
          </Button>
        )}
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      {editing === null && (
        <Button type="button" variant="secondary" onClick={() => open(null)}>
          <Plus aria-hidden className="size-4" />
          {t('add')}
        </Button>
      )}
      {editing === 'new' && (
        <section className="bg-surface-base border-border-muted rounded-card elevation-resting border p-5">
          {form}
        </section>
      )}
      {replies.length > 0 && (
        <ul aria-label={t('title')} className="m-0 list-none space-y-3 p-0">
          {replies.map((reply) => (
            <li
              key={reply.id}
              className="bg-surface-base border-border-muted rounded-card elevation-resting space-y-3 border p-4"
            >
              {editing === reply.id ? (
                form
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="type-body-emphasis text-text m-0">
                      <span className="font-mono">/{reply.shortcut}</span> · {reply.title}
                    </p>
                    <span className="flex gap-1">
                      <Button
                        type="button"
                        variant="quiet"
                        aria-label={t('editLabel', { title: reply.title })}
                        onClick={() => open(reply)}
                      >
                        <Pencil aria-hidden className="size-4" />
                        {t('edit')}
                      </Button>
                      <Button
                        type="button"
                        variant="quiet"
                        aria-label={t('deleteLabel', { title: reply.title })}
                        onClick={() => setDeleting(reply)}
                      >
                        <Trash2 aria-hidden className="size-4" />
                        {t('delete')}
                      </Button>
                    </span>
                  </div>
                  <p className="type-body text-text-muted m-0 whitespace-pre-line">{reply.body}</p>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <Dialog
        open={deleting !== null}
        onOpenChange={(next) => !next && setDeleting(null)}
        locked={busy}
        size="sm"
        title={t('deleteTitle', { shortcut: deleting?.shortcut ?? '' })}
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
    </div>
  );
}
