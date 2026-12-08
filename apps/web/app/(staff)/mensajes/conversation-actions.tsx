'use client';

/**
 * Las acciones de un chat (5/11): tomarlo, responder y cerrarlo. Después de cada una se
 * refresca la página: el hilo lo pinta el servidor.
 */

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Bold,
  CircleX,
  Code,
  Italic,
  List,
  MessageSquareText,
  MousePointerClick,
  Plus,
  Quote,
  Send,
  Strikethrough,
  X,
} from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { useAnnounce } from '@/lib/a11y/announce';
import { apiErrorText } from '@/lib/http/api-error-text';
import type { ChannelFeatures } from '@/features/messaging/channels';
import type { QuickReply } from '@/features/messaging/quick-replies';
import { MessageText } from './message-text';
import { useReplyTarget } from './reply-target';
import { Menu, MenuItem, Textarea } from '@fluxus-ui/ui/react';

function usePost(conversationId: string) {
  const t = useTranslations('messaging.actions');
  const router = useRouter();
  const { announce } = useAnnounce();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const post = async (
    action: 'take' | 'messages' | 'close' | 'person' | 'payment-link' | 'follow-up',
    ok: string,
    body?: unknown
  ): Promise<unknown> => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body ?? {}),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(apiErrorText(payload, t('error')));
        return false;
      }
      announce(ok);
      router.refresh();
      return payload?.data ?? true;
    } catch {
      setError(t('error'));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, post };
}

function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="type-caption text-status-error-base m-0">
      {error}
    </p>
  );
}

export function TakeAction({ conversationId }: { conversationId: string }) {
  const t = useTranslations('messaging.actions');
  const { busy, error, post } = usePost(conversationId);
  return (
    <div className="space-y-2">
      <Button
        type="button"
        loading={busy}
        data-shortcut="take"
        onClick={() => void post('take', t('taken'))}
      >
        {t('take')}
      </Button>
      <ErrorText error={error} />
    </div>
  );
}

/** Marcas de formato de WhatsApp: envuelven la selección o, en líneas, la prefijan. */
const MARKS = [
  { key: 'bold', icon: Bold, wrap: '*' },
  { key: 'italic', icon: Italic, wrap: '_' },
  { key: 'strike', icon: Strikethrough, wrap: '~' },
  { key: 'mono', icon: Code, wrap: '```' },
  { key: 'list', icon: List, prefix: '- ' },
  { key: 'quote', icon: Quote, prefix: '> ' },
] as const;

// Pantalla táctil: ahí Enter y «/» se escriben, para no cerrar el teclado.
const touch = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

export function ReplyForm({
  conversationId,
  features,
  quickReplies = [],
}: {
  conversationId: string;
  features: ChannelFeatures;
  /** Lo que dice el bot sobre cada tema, para ponerlo en la caja y ajustarlo (6/12). */
  quickReplies?: QuickReply[];
}) {
  const t = useTranslations('messaging.actions');
  const { busy, error, post } = usePost(conversationId);
  const { target, setTarget } = useReplyTarget();
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [buttons, setButtons] = useState<string[] | null>(null);
  const [showFormat, setShowFormat] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [closing, setClosing] = useState(false);

  // La caja crece con lo escrito, como en WhatsApp, hasta 12rem; luego se desplaza.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 192)}px`;
  }, [text]);

  const mark = (m: (typeof MARKS)[number]) => {
    const el = area.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    let next: string;
    let cursor: [number, number];
    if ('wrap' in m) {
      next = text.slice(0, a) + m.wrap + text.slice(a, b) + m.wrap + text.slice(b);
      cursor = [a + m.wrap.length, b + m.wrap.length];
    } else {
      // Prefija cada línea tocada por la selección.
      const start = text.lastIndexOf('\n', a - 1) + 1;
      const block = text
        .slice(start, b)
        .split('\n')
        .map((line) => m.prefix + line)
        .join('\n');
      next = text.slice(0, start) + block + text.slice(b);
      cursor = [start + block.length, start + block.length];
    }
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(...cursor);
    });
  };

  // Al final de lo escrito, con un renglón en blanco: no pisa lo que ya había.
  const insert = (reply: string) => {
    setText((current) => (current.trim() ? `${current.trimEnd()}\n\n${reply}` : reply));
    requestAnimationFrame(() => area.current?.focus());
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !text.trim()) return;
    const titles = (buttons ?? []).map((b) => b.trim()).filter(Boolean);
    const sent = await post('messages', t('sent'), {
      body: text,
      replyToId: target?.id ?? null,
      ...(titles.length ? { buttons: titles } : {}),
    });
    if (sent) {
      // La caja sigue abierta mientras sale: lo escrito después no se pierde.
      setText((current) =>
        current.startsWith(text) ? current.slice(text.length).trimStart() : current
      );
      setTarget(null);
      setButtons(null);
    }
  };

  const limits = features.buttons;

  // Un botón de icono de la barra de escribir: 44 px y su nombre para el lector de pantalla.
  const iconButton =
    'text-text-muted hover:bg-surface-sunken hover:text-text rounded-full inline-flex size-11 shrink-0 items-center justify-center disabled:opacity-50';

  return (
    // La barra de escribir de WhatsApp (8/12): «+» con lo ocasional, las respuestas rápidas en un
    // menú flotante y la caja con el botón de enviar en la misma fila.
    <form onSubmit={(e) => void onSubmit(e)} className="space-y-2">
      <Label htmlFor="chat-reply" className="sr-only">
        {t('replyLabel')}
      </Label>
      {target && (
        <div className="border-accent-base bg-surface-sunken rounded-control flex items-start gap-2 border-l-4 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="type-caption text-text-muted m-0">
              {t('replyingTo', { name: target.author })}
            </p>
            <p className="type-caption text-text m-0 truncate">{target.body}</p>
          </div>
          <button
            type="button"
            onClick={() => setTarget(null)}
            aria-label={t('cancelQuote')}
            className="text-text-muted hover:text-text rounded-control inline-flex size-8 shrink-0 items-center justify-center"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      )}
      {features.format === 'whatsapp' && showFormat && (
        <div role="toolbar" aria-label={t('formatLabel')} className="flex flex-wrap gap-1">
          {MARKS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => mark(m)}
              disabled={busy}
              aria-label={t(`format.${m.key}`)}
              title={t(`format.${m.key}`)}
              className="rounded-control text-text-muted hover:bg-surface-sunken hover:text-text inline-flex size-8 items-center justify-center"
            >
              <m.icon aria-hidden className="size-4" />
            </button>
          ))}
        </div>
      )}
      {features.format === 'whatsapp' && /[*_~`>]|^- /m.test(text) && (
        <div className="rounded-card border-border-muted space-y-1 border px-4 py-2">
          <p className="type-caption text-text-muted m-0">{t('preview')}</p>
          <MessageText text={text} format={features.format} />
        </div>
      )}
      {limits && buttons !== null && (
        <fieldset className="space-y-2">
          <legend className="type-caption text-text-muted">
            {t('buttonsLegend', { max: limits.max, chars: limits.titleMax })}
          </legend>
          {buttons.map((value, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                value={value}
                maxLength={limits.titleMax}
                aria-label={t('buttonLabel', { n: i + 1 })}
                onChange={(e) => setButtons(buttons.map((b, j) => (j === i ? e.target.value : b)))}
              />
              <button
                type="button"
                onClick={() => {
                  const next = buttons.filter((_, j) => j !== i);
                  setButtons(next.length ? next : null);
                }}
                aria-label={t('removeButton', { n: i + 1 })}
                className="text-text-muted hover:text-text rounded-control inline-flex size-8 shrink-0 items-center justify-center"
              >
                <X aria-hidden className="size-4" />
              </button>
            </div>
          ))}
          {buttons.length < limits.max && (
            <Button type="button" variant="quiet" onClick={() => setButtons([...buttons, ''])}>
              {t('anotherButton')}
            </Button>
          )}
        </fieldset>
      )}
      <div className="bg-surface-base border-border focus-within:border-accent-base focus-within:ring-accent-base rounded-card flex items-end gap-1 border p-1 focus-within:ring-2">
        <Menu
          label={t('more')}
          placement="top-start"
          trigger={
            <button type="button" aria-label={t('more')} title={t('more')} className={iconButton}>
              <Plus aria-hidden className="size-5" />
            </button>
          }
        >
          {features.format === 'whatsapp' && (
            <MenuItem icon={<Bold aria-hidden />} onSelect={() => setShowFormat(!showFormat)}>
              {showFormat ? t('formatHide') : t('formatShow')}
            </MenuItem>
          )}
          {limits && (
            <MenuItem
              icon={<MousePointerClick aria-hidden />}
              disabled={buttons !== null}
              onSelect={() => setButtons([''])}
            >
              {t('addButtons')}
            </MenuItem>
          )}
          <MenuItem icon={<CircleX aria-hidden />} onSelect={() => setClosing(true)}>
            {t('close')}
          </MenuItem>
        </Menu>
        {quickReplies.length > 0 && (
          <Menu
            label={t('quick.label')}
            placement="top-start"
            open={quickOpen}
            onOpenChange={setQuickOpen}
            trigger={
              <button
                type="button"
                aria-label={t('quick.label')}
                title={t('quick.label')}
                disabled={busy}
                data-quick-trigger
                className={iconButton}
              >
                <MessageSquareText aria-hidden className="size-5" />
              </button>
            }
          >
            {quickReplies.map((reply) => (
              <MenuItem
                key={reply.id}
                lines={1}
                description={
                  reply.text.length > 42 ? `${reply.text.slice(0, 42).trimEnd()}…` : reply.text
                }
                onSelect={() => insert(reply.text)}
              >
                {t(`quick.items.${reply.id}`)}
              </MenuItem>
            ))}
          </Menu>
        )}
        <Textarea
          ref={area}
          id="chat-reply"
          name="body"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // «/» en la caja vacía abre las respuestas rápidas, como en WhatsApp Business.
            if (e.key === '/' && text === '' && quickReplies.length > 0 && !touch()) {
              e.preventDefault();
              setQuickOpen(true);
              // Abierto desde la caja, el foco pasa a la primera respuesta: Enter la elige.
              const trigger = e.currentTarget.form?.querySelector('[data-quick-trigger]');
              requestAnimationFrame(() =>
                requestAnimationFrame(() =>
                  document
                    .getElementById(trigger?.getAttribute('aria-controls') ?? '')
                    ?.querySelector<HTMLElement>('[role="menuitem"]')
                    ?.focus()
                )
              );
              return;
            }
            // Enter envía; Mayús+Enter es salto de línea, como en WhatsApp Web. En el celular
            // Enter es salto de línea: se envía con el botón.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !touch()) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          rows={1}
          maxLength={4_000}
          placeholder={t('placeholder')}
          // El anillo de foco lo lleva la barra entera (`focus-within`), no la caja.
          className="min-h-11 flex-1 resize-none !border-0 bg-transparent py-2.5 !shadow-none !outline-none"
        />
        <button
          type="submit"
          aria-label={t('send')}
          title={t('send')}
          disabled={busy || !text.trim()}
          aria-busy={busy || undefined}
          // Tocar enviar no le quita el foco a la caja: el teclado del celular no se cierra.
          onPointerDown={(e) => e.preventDefault()}
          className="bg-accent-base text-text-on-accent hover:bg-accent-hover inline-flex size-11 shrink-0 items-center justify-center rounded-full disabled:opacity-50"
        >
          <Send aria-hidden className="size-5" />
        </button>
      </div>
      <ErrorText error={error} />
      {/* La tecla E de los atajos pulsa este botón: cerrar vive en «+». */}
      <button type="button" hidden data-shortcut="close" onClick={() => setClosing(true)} />
      {closing && (
        <CloseConfirm
          conversationId={conversationId}
          onCancel={() => {
            setClosing(false);
            // Con teclado físico se vuelve a escribir; en el celular no se abre el teclado solo.
            if (!touch()) area.current?.focus();
          }}
        />
      )}
    </form>
  );
}

/** Fuera de las 24 h (22/11): la plantilla aprobada para que vuelva a escribir. */
export function FollowUpAction({ conversationId }: { conversationId: string }) {
  const t = useTranslations('messaging.actions');
  const { busy, error, post } = usePost(conversationId);
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        loading={busy}
        onClick={() => void post('follow-up', t('followUpSent'))}
      >
        {t('followUp')}
      </Button>
      <p className="type-caption text-text-muted m-0">{t('followUpHint')}</p>
      <ErrorText error={error} />
    </div>
  );
}

/** Cerrar pide confirmación en línea, como descartar una solicitud. */
function CloseConfirm({
  conversationId,
  onCancel,
}: {
  conversationId: string;
  onCancel: () => void;
}) {
  const t = useTranslations('messaging.actions');
  const { busy, error, post } = usePost(conversationId);
  const confirm = useRef<HTMLSpanElement>(null);
  // El foco pasa a confirmar: el botón o el menú que lo tenía ya no está.
  useEffect(() => {
    confirm.current?.querySelector('button')?.focus();
  }, []);
  return (
    <span ref={confirm} className="inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        loading={busy}
        onClick={() => void post('close', t('closed'))}
      >
        {t('confirmClose')}
      </Button>
      <Button type="button" variant="quiet" onClick={onCancel}>
        {t('cancel')}
      </Button>
      <ErrorText error={error} />
    </span>
  );
}

/** Sin caja de respuesta (fuera de las 24 h), cerrar va en un botón. */
export function CloseAction({ conversationId }: { conversationId: string }) {
  const t = useTranslations('messaging.actions');
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return <CloseConfirm conversationId={conversationId} onCancel={() => setConfirming(false)} />;
  }
  return (
    <Button type="button" variant="quiet" data-shortcut="close" onClick={() => setConfirming(true)}>
      {t('close')}
    </Button>
  );
}

/** «Crear persona» con los datos de inscripción del chat: lleva a su ficha para invitarla. */
export function CreatePersonAction({ conversationId }: { conversationId: string }) {
  const t = useTranslations('messaging.actions');
  const router = useRouter();
  const { busy, error, post } = usePost(conversationId);
  const onClick = async () => {
    const result = await post('person', t('personCreated'));
    const code = typeof result === 'object' ? (result as { personCode?: string }).personCode : null;
    if (code) router.push(`/personas/${code}`);
  };
  return (
    <div className="space-y-2">
      <Button type="button" variant="secondary" loading={busy} onClick={() => void onClick()}>
        {t('createPerson')}
      </Button>
      <ErrorText error={error} />
    </div>
  );
}

/** «Link de pago» de la próxima cuota: Bold lo envía al correo o queda en el chat (19/11). */
export function PaymentLinkAction({
  conversationId,
  hasEmail,
  canChat,
}: {
  conversationId: string;
  hasEmail: boolean;
  /** Dentro de las 24 h de WhatsApp. */
  canChat: boolean;
}) {
  const t = useTranslations('messaging.actions');
  const { busy, error, post } = usePost(conversationId);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={busy || !canChat}
          onClick={() => void post('payment-link', t('linkInChat'), { delivery: 'chat' })}
        >
          {t('linkToChat')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={busy || !hasEmail}
          onClick={() => void post('payment-link', t('linkEmailed'), { delivery: 'email' })}
        >
          {t('linkByEmail')}
        </Button>
      </div>
      {!canChat && <p className="type-caption text-text-muted m-0">{t('linkNoWindow')}</p>}
      {!hasEmail && <p className="type-caption text-text-muted m-0">{t('linkNoEmail')}</p>}
      <ErrorText error={error} />
    </div>
  );
}
