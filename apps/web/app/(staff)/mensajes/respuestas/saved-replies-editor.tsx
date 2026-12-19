'use client';

/** Crear, editar y borrar las plantillas del equipo (14/12; con botones, 19/12). */

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Pencil, Plus, Trash2, X } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { FormField, FormInput, FormTextarea } from '@/components/atoms/form-field';
import { Input } from '@/components/atoms/input';
import { Dialog, DialogClose } from '@/components/organisms/dialog';
import { useToast } from '@/components/organisms/toaster';
import { apiErrorText } from '@/lib/http/api-error-text';
import type { SavedReplyView } from '@/features/messaging/server/saved-replies.service';

const MAX_BUTTONS = 3;
const MAX_TITLE = 20;

type Draft = { shortcut: string; title: string; body: string; buttons: string[] };
const EMPTY: Draft = { shortcut: '', title: '', body: '', buttons: [] };

/** El atajo que sale del nombre mientras no se escriba uno: «¿Seguimos?» → «seguimos». */
export const shortcutOf = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);

const clean = (buttons: string[]) => buttons.map((b) => b.trim()).filter(Boolean);
const repeated = (buttons: string[]) => {
  const titles = clean(buttons).map((b) => b.toLowerCase());
  return new Set(titles).size < titles.length;
};

/** El mensaje como le llega por WhatsApp: el texto y, debajo, un botón por fila. */
export function WhatsAppPreview({ body, buttons }: { body: string; buttons: string[] }) {
  const t = useTranslations('messaging.savedReplies');
  const titles = clean(buttons);
  return (
    <figure className="bg-surface-sunken rounded-card m-0 space-y-2 p-4">
      <figcaption className="type-caption text-text-muted">{t('preview')}</figcaption>
      <div className="bg-surface-base border-border-muted rounded-card max-w-sm overflow-hidden border">
        <p
          className={`type-body m-0 whitespace-pre-line px-3 py-2 ${body.trim() ? 'text-text' : 'text-text-muted'}`}
        >
          {body.trim() || t('bodyPlaceholder')}
        </p>
        {titles.map((title, i) => (
          <p
            key={`${i}-${title}`}
            className="type-body-emphasis text-text-link border-border-muted m-0 border-t px-3 py-2 text-center"
          >
            {title}
          </p>
        ))}
      </div>
    </figure>
  );
}

export function SavedRepliesEditor({ replies }: { replies: SavedReplyView[] }) {
  const t = useTranslations('messaging.savedReplies');
  const router = useRouter();
  const { toast } = useToast();
  // `new` = el formulario de una nueva; un id = editando esa.
  const [editing, setEditing] = useState<string | null>(replies.length === 0 ? 'new' : null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  // El atajo sigue al nombre hasta que se escribe a mano.
  const [ownShortcut, setOwnShortcut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SavedReplyView | null>(null);
  const [query, setQuery] = useState('');

  const open = (reply: SavedReplyView | null) => {
    setError(null);
    setOwnShortcut(reply !== null);
    setDraft(
      reply
        ? {
            shortcut: reply.shortcut,
            title: reply.title,
            body: reply.body,
            buttons: reply.buttons,
          }
        : EMPTY
    );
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
    if (repeated(draft.buttons)) return;
    const body = { ...draft, buttons: clean(draft.buttons) };
    const ok =
      editing === 'new'
        ? await request('/api/saved-replies', 'POST', body)
        : await request(`/api/saved-replies/${editing}`, 'PATCH', body);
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

  const setButton = (i: number, value: string) =>
    setDraft({ ...draft, buttons: draft.buttons.map((b, j) => (j === i ? value : b)) });

  const form = (
    <form onSubmit={(e) => void save(e)} className="space-y-4" aria-label={t('formLabel')}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <FormField label={t('titleField')} name="title" required>
          <FormInput
            name="title"
            autoComplete="off"
            value={draft.title}
            maxLength={60}
            onChange={(e) =>
              setDraft({
                ...draft,
                title: e.target.value,
                ...(ownShortcut ? {} : { shortcut: shortcutOf(e.target.value) }),
              })
            }
          />
        </FormField>
        <FormField label={t('shortcut')} name="shortcut" hint={t('shortcutHint')} required>
          <FormInput
            name="shortcut"
            autoComplete="off"
            value={draft.shortcut}
            maxLength={31}
            onChange={(e) => {
              setOwnShortcut(true);
              setDraft({ ...draft, shortcut: e.target.value });
            }}
          />
        </FormField>
      </div>
      <FormField label={t('body')} name="body" hint={t('bodyHint')} required>
        <FormTextarea
          name="body"
          rows={4}
          value={draft.body}
          maxLength={4000}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        />
      </FormField>
      <fieldset className="m-0 space-y-2 border-0 p-0">
        <legend className="type-body-emphasis text-text mb-1">{t('buttons')}</legend>
        <p className="type-caption text-text-muted m-0">{t('buttonsHint')}</p>
        {draft.buttons.map((value, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              name={`button-${i}`}
              aria-label={t('buttonLabel', { n: i + 1 })}
              value={value}
              maxLength={MAX_TITLE}
              onChange={(e) => setButton(i, e.target.value)}
            />
            <span className="type-caption text-text-muted w-12 shrink-0 text-end" aria-hidden>
              {value.length}/{MAX_TITLE}
            </span>
            <Button
              type="button"
              variant="quiet"
              aria-label={t('removeButton', { n: i + 1 })}
              onClick={() =>
                setDraft({ ...draft, buttons: draft.buttons.filter((_, j) => j !== i) })
              }
            >
              <X aria-hidden className="size-4" />
            </Button>
          </div>
        ))}
        {repeated(draft.buttons) && (
          <p role="alert" className="type-caption text-status-error-base m-0">
            {t('repeated')}
          </p>
        )}
        {draft.buttons.length < MAX_BUTTONS && (
          <Button
            type="button"
            variant="quiet"
            onClick={() => {
              const n = draft.buttons.length;
              setDraft({ ...draft, buttons: [...draft.buttons, ''] });
              // El botón nuevo se escribe enseguida.
              requestAnimationFrame(() =>
                document.querySelector<HTMLInputElement>(`input[name="button-${n}"]`)?.focus()
              );
            }}
          >
            <Plus aria-hidden className="size-4" />
            {t('addButton')}
          </Button>
        )}
      </fieldset>
      <WhatsAppPreview body={draft.body} buttons={draft.buttons} />
      {error && (
        <p role="alert" className="type-caption text-status-error-base m-0">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={repeated(draft.buttons)}>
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

  const q = query.trim().toLowerCase();
  const shown = q
    ? replies.filter((r) =>
        [r.shortcut, r.title, r.body, ...r.buttons].some((s) => s.toLowerCase().includes(q))
      )
    : replies;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        {editing === null && (
          <Button type="button" variant="secondary" onClick={() => open(null)}>
            <Plus aria-hidden className="size-4" />
            {t('add')}
          </Button>
        )}
        {replies.length > 3 && (
          <FormField label={t('search')} name="q" className="min-w-0 flex-1 sm:max-w-sm">
            <FormInput
              name="q"
              type="search"
              value={query}
              placeholder={t('searchPlaceholder')}
              onChange={(e) => setQuery(e.target.value)}
            />
          </FormField>
        )}
      </div>
      {editing === 'new' && (
        <section className="bg-surface-base border-border-muted rounded-card elevation-resting border p-5">
          {form}
        </section>
      )}
      {q && shown.length === 0 && <p className="type-body text-text-muted m-0">{t('noMatches')}</p>}
      {shown.length > 0 && (
        <ul aria-label={t('title')} className="m-0 list-none space-y-3 p-0">
          {shown.map((reply) => (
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
                      {reply.title}{' '}
                      <span className="type-body text-text-muted font-mono">/{reply.shortcut}</span>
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
                  {reply.buttons.length > 0 && (
                    <ul
                      aria-label={t('buttons')}
                      className="m-0 flex list-none flex-wrap gap-2 p-0"
                    >
                      {reply.buttons.map((b) => (
                        <li
                          key={b}
                          className="type-caption text-text-link border-border-muted rounded-pill border px-3 py-1"
                        >
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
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
        title={t('deleteTitle', { title: deleting?.title ?? '' })}
        description={t('deleteConfirm')}
        actions={
          <>
            <DialogClose>
              <Button type="button" variant="secondary" disabled={busy}>
                {t('keep')}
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
