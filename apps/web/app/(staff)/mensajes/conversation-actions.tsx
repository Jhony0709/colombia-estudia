'use client';

/**
 * Las acciones de un chat (5/11): tomarlo, responder y cerrarlo. Después de cada una se
 * refresca la página: el hilo lo pinta el servidor.
 */

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Bold,
  CircleX,
  Code,
  Italic,
  List,
  MessageSquareText,
  Mic,
  MousePointerClick,
  Plus,
  Quote,
  Send,
  Settings2,
  Strikethrough,
  X,
} from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { FormField, FormInput, FormSelect } from '@/components/atoms/form-field';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { useAnnounce } from '@/lib/a11y/announce';
import { apiErrorText } from '@/lib/http/api-error-text';
import type { ChannelFeatures } from '@/features/messaging/channels';
import type { QuickReply } from '@/features/messaging/quick-replies';
import { MessageText } from './message-text';
import { useReplyTarget } from './reply-target';
import { VoiceRecorder, useRecordingType } from './voice-recorder';
import { Menu, MenuGroup, MenuItem, Textarea } from '@fluxus-ui/ui/react';

function usePost(conversationId: string) {
  const t = useTranslations('messaging.actions');
  const router = useRouter();
  const { announce } = useAnnounce();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const post = async (
    action:
      | 'take'
      | 'messages'
      | 'close'
      | 'person'
      | 'payment-link'
      | 'follow-up'
      | 'service-request'
      | 'service-link'
      | 'link',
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

/** Una respuesta para la caja: las del equipo (14/12) y las sugeridas del bot, con su atajo. */
interface Pick {
  key: string;
  shortcut: string;
  label: string;
  text: string;
  /** Los botones de la plantilla (19/12). */
  buttons: string[];
}

export interface TeamReply {
  id: string;
  shortcut: string;
  title: string;
  body: string;
  buttons: string[];
}

export function ReplyForm({
  conversationId,
  features,
  quickReplies = [],
  teamReplies = [],
}: {
  conversationId: string;
  features: ChannelFeatures;
  /** Lo que dice el bot sobre cada tema, para ponerlo en la caja y ajustarlo (6/12). */
  quickReplies?: QuickReply[];
  /** Las propias del equipo (14/12): `/atajo`. */
  teamReplies?: TeamReply[];
}) {
  const t = useTranslations('messaging.actions');
  const { busy, error, post } = usePost(conversationId);
  const { target, setTarget } = useReplyTarget();
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [buttons, setButtons] = useState<string[] | null>(null);
  const [showFormat, setShowFormat] = useState(false);
  const [closing, setClosing] = useState(false);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const recordingType = useRecordingType();
  const [recording, setRecording] = useState(false);

  const picks: Pick[] = [
    ...teamReplies.map((r) => ({
      key: `team:${r.id}`,
      shortcut: r.shortcut,
      label: r.title,
      text: r.body,
      buttons: r.buttons,
    })),
    ...quickReplies.map((r) => ({
      key: `bot:${r.id}`,
      shortcut: r.id.replace(/_/g, '-'),
      label: t(`quick.items.${r.id}`),
      text: r.text,
      buttons: [],
    })),
  ];
  // «/» al empezar abre la lista y lo que sigue la filtra, como en WhatsApp Business (14/12).
  const query = /^\/([^\s/]*)$/.exec(text)?.[1]?.toLowerCase() ?? null;
  const matches =
    query === null || dismissed
      ? []
      : picks.filter((p) => p.shortcut.startsWith(query) || p.label.toLowerCase().includes(query));
  const listOpen = matches.length > 0;
  const current = Math.min(active, Math.max(matches.length - 1, 0));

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

  // Una plantilla con botones los deja puestos, para ajustarlos antes de enviar (19/12).
  const applyButtons = (titles: string[]) => {
    if (features.buttons && titles.length > 0) setButtons(titles.slice(0, features.buttons.max));
  };

  const choose = (pick: Pick) => {
    setText(pick.text);
    applyButtons(pick.buttons);
    setActive(0);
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
      {recording && recordingType ? (
        <VoiceRecorder
          conversationId={conversationId}
          type={recordingType}
          replyToId={target?.id ?? null}
          onClose={() => {
            setRecording(false);
            if (!touch()) requestAnimationFrame(() => area.current?.focus());
          }}
          onSent={() => {
            setRecording(false);
            setTarget(null);
          }}
        />
      ) : (
        <div className="bg-surface-base border-border focus-within:border-accent-base focus-within:ring-accent-base rounded-card relative flex items-end gap-1 border p-1 focus-within:ring-2">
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
          {picks.length > 0 && (
            <Menu
              label={t('quick.label')}
              placement="top-start"
              trigger={
                <button
                  type="button"
                  aria-label={t('quick.label')}
                  title={t('quick.label')}
                  disabled={busy}
                  className={iconButton}
                >
                  <MessageSquareText aria-hidden className="size-5" />
                </button>
              }
            >
              {teamReplies.length > 0 && (
                <MenuGroup label={t('quick.team')}>
                  {teamReplies.map((reply) => (
                    <MenuItem
                      key={reply.id}
                      lines={1}
                      description={
                        reply.buttons.length > 0
                          ? `/${reply.shortcut} · ${t('quick.withButtons', { count: reply.buttons.length })}`
                          : `/${reply.shortcut}`
                      }
                      onSelect={() => {
                        insert(reply.body);
                        applyButtons(reply.buttons);
                      }}
                    >
                      {reply.title}
                    </MenuItem>
                  ))}
                </MenuGroup>
              )}
              {quickReplies.length > 0 && (
                <MenuGroup label={t('quick.suggested')}>
                  {quickReplies.map((reply) => (
                    <MenuItem
                      key={reply.id}
                      lines={1}
                      description={
                        reply.text.length > 42
                          ? `${reply.text.slice(0, 42).trimEnd()}…`
                          : reply.text
                      }
                      onSelect={() => insert(reply.text)}
                    >
                      {t(`quick.items.${reply.id}`)}
                    </MenuItem>
                  ))}
                </MenuGroup>
              )}
              <MenuItem as={Link} href="/mensajes/respuestas" icon={<Settings2 aria-hidden />}>
                {t('quick.manage')}
              </MenuItem>
            </Menu>
          )}
          {listOpen && (
            <div
              id="chat-quick-list"
              role="listbox"
              aria-label={t('quick.label')}
              className="bg-surface-base border-border-muted rounded-card elevation-floating absolute inset-x-0 bottom-full z-10 mb-2 max-h-72 overflow-y-auto border p-1"
            >
              {matches.map((pick, i) => (
                <div
                  key={pick.key}
                  id={`chat-quick-${i}`}
                  role="option"
                  aria-selected={i === current}
                  // El foco se queda en la caja: el clic no se lo quita.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(pick)}
                  // El teclado va por la caja (`aria-activedescendant`); esto es por si llega aquí.
                  tabIndex={-1}
                  onKeyDown={(e) => e.key === 'Enter' && choose(pick)}
                  className={`rounded-control cursor-pointer px-3 py-2 ${
                    i === current ? 'bg-surface-sunken' : ''
                  }`}
                >
                  <span className="type-body-emphasis text-text block">
                    <span className="font-mono">/{pick.shortcut}</span> · {pick.label}
                  </span>
                  <span className="type-caption text-text-muted block truncate">{pick.text}</span>
                </div>
              ))}
            </div>
          )}
          <Textarea
            ref={area}
            id="chat-reply"
            name="body"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setActive(0);
              setDismissed(false);
            }}
            // Caja de texto con lista (14/12): `textarea` no admite el rol combobox.
            aria-autocomplete={picks.length > 0 ? 'list' : undefined}
            aria-controls={listOpen ? 'chat-quick-list' : undefined}
            aria-activedescendant={listOpen ? `chat-quick-${current}` : undefined}
            onKeyDown={(e) => {
              if (listOpen) {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  const step = e.key === 'ArrowDown' ? 1 : -1;
                  setActive((current + step + matches.length) % matches.length);
                  return;
                }
                if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
                  e.preventDefault();
                  choose(matches[current]!);
                  return;
                }
                if (e.key === 'Escape') {
                  // Escape cierra la lista; el segundo suelta la caja (atajos).
                  e.preventDefault();
                  e.stopPropagation();
                  setDismissed(true);
                  return;
                }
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
          {/* Con la caja vacía, el micrófono ocupa el lugar de enviar, como en WhatsApp (18/12). */}
          {recordingType && !text.trim() && buttons === null ? (
            <button
              type="button"
              aria-label={t('voice.record')}
              title={t('voice.record')}
              disabled={busy}
              onClick={() => setRecording(true)}
              className="bg-accent-base text-text-on-accent hover:bg-accent-hover inline-flex size-11 shrink-0 items-center justify-center rounded-full disabled:opacity-50"
            >
              <Mic aria-hidden className="size-5" />
            </button>
          ) : (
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
          )}
        </div>
      )}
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

/** «Cobro rápido» (14/12): un link por los componentes siguientes, cuando no hay cuota pendiente. */
export function QuickChargeAction({
  conversationId,
  stages,
  hasEmail,
  canChat,
}: {
  conversationId: string;
  /** Los componentes siguientes, en orden, con su precio. */
  stages: Array<{ name: string; amount: number }>;
  hasEmail: boolean;
  /** Dentro de las 24 h de WhatsApp. */
  canChat: boolean;
}) {
  const t = useTranslations('messaging.actions');
  const format = useFormatter();
  const { busy, error, post } = usePost(conversationId);
  const [count, setCount] = useState(1);
  const chosen = stages.slice(0, count);
  const cop = (n: number) =>
    format.number(n, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const send = (delivery: 'chat' | 'email') =>
    void post('payment-link', t(delivery === 'chat' ? 'linkInChat' : 'linkEmailed'), {
      delivery,
      components: count,
    });
  return (
    <div className="space-y-3">
      {stages.length > 1 && (
        <FormField label={t('quickCount')} name="components">
          <FormSelect
            name="components"
            value={count}
            disabled={busy}
            onChange={(e) => setCount(Number(e.target.value))}
          >
            {stages.map((_stage, i) => (
              <option key={i} value={i + 1}>
                {t('quickOption', { count: i + 1 })}
              </option>
            ))}
          </FormSelect>
        </FormField>
      )}
      <p className="type-body text-text m-0" aria-live="polite">
        {t('quickTotal', {
          amount: cop(chosen.reduce((sum, stage) => sum + stage.amount, 0)),
          names: chosen.map((stage) => `«${stage.name}»`).join(', '),
        })}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={busy || !canChat}
          onClick={() => send('chat')}
        >
          {t('linkToChat')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={busy || !hasEmail}
          onClick={() => send('email')}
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

/** «Enlazar por correo» (14/12): el chat queda con la cuenta que tiene ese correo. */
export function LinkByEmailAction({ conversationId }: { conversationId: string }) {
  const t = useTranslations('messaging.actions');
  const { busy, error, post } = usePost(conversationId);
  const [email, setEmail] = useState('');
  const ready = /^\S+@\S+\.\S+$/.test(email.trim());
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) void post('link', t('linked'), { email: email.trim() });
      }}
    >
      <FormField label={t('linkEmail')} name="email" hint={t('linkEmailHint')}>
        <FormInput
          type="email"
          name="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </FormField>
      <Button type="submit" variant="secondary" loading={busy} disabled={!ready}>
        {t('link')}
      </Button>
      <ErrorText error={error} />
    </form>
  );
}

interface ChatService {
  id: string;
  code: string;
  kind: 'STUDY_CERTIFICATE' | 'GRADUATION';
  status: 'AWAITING_PAYMENT' | 'PAID';
  pending: number;
  payable: boolean;
}

/** «Trámites» de la persona enlazada (14/12): pedir certificado o grado y enviar su link. */
export function ServiceRequestsAction({
  conversationId,
  open,
  can,
  hasEmail,
  canChat,
}: {
  conversationId: string;
  open: ChatService[];
  can: { STUDY_CERTIFICATE: boolean; GRADUATION: boolean };
  hasEmail: boolean;
  /** Dentro de las 24 h de WhatsApp. */
  canChat: boolean;
}) {
  const t = useTranslations('messaging.actions');
  const format = useFormatter();
  const { busy, error, post } = usePost(conversationId);
  const [asking, setAsking] = useState(false);
  const [place, setPlace] = useState('');
  const [reason, setReason] = useState('');
  const cop = (n: number) =>
    format.number(n, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const has = (kind: ChatService['kind']) => open.some((r) => r.kind === kind);
  const ready = place.trim().length >= 2 && reason.trim().length >= 3;

  return (
    <div className="space-y-3">
      {open.length > 0 && (
        <ul className="m-0 list-none space-y-3 p-0">
          {open.map((r) => (
            <li key={r.id} className="space-y-2">
              <p className="type-body text-text m-0">
                {t(`service.kind.${r.kind}`)} · <span className="font-mono">{r.code}</span> ·{' '}
                {r.status === 'PAID'
                  ? t('service.paid')
                  : r.payable
                    ? t('service.pending', { amount: cop(r.pending) })
                    : t('service.managed')}
              </p>
              {r.status === 'AWAITING_PAYMENT' && r.payable && r.pending > 0 && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy || !canChat}
                    onClick={() =>
                      void post('service-link', t('linkInChat'), {
                        requestId: r.id,
                        delivery: 'chat',
                      })
                    }
                  >
                    {t('linkToChat')}
                    <span className="sr-only"> {r.code}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busy || !hasEmail}
                    onClick={() =>
                      void post('service-link', t('linkEmailed'), {
                        requestId: r.id,
                        delivery: 'email',
                      })
                    }
                  >
                    {t('linkByEmail')}
                    <span className="sr-only"> {r.code}</span>
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {asking ? (
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ready) return;
            const ok = await post('service-request', t('service.created'), {
              kind: 'STUDY_CERTIFICATE',
              documentPlace: place.trim(),
              reason: reason.trim(),
            });
            if (ok) setAsking(false);
          }}
        >
          <FormField label={t('service.documentPlace')} name="documentPlace">
            <FormInput
              name="documentPlace"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
            />
          </FormField>
          <FormField label={t('service.reason')} name="reason">
            <FormInput name="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary" loading={busy} disabled={!ready}>
              {t('service.create')}
            </Button>
            <Button type="button" variant="quiet" onClick={() => setAsking(false)}>
              {t('cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {can.STUDY_CERTIFICATE && !has('STUDY_CERTIFICATE') && (
            <Button type="button" variant="quiet" disabled={busy} onClick={() => setAsking(true)}>
              {t('service.askCertificate')}
            </Button>
          )}
          {can.GRADUATION && !has('GRADUATION') && (
            <Button
              type="button"
              variant="quiet"
              loading={busy}
              onClick={() =>
                void post('service-request', t('service.created'), { kind: 'GRADUATION' })
              }
            >
              {t('service.askGraduation')}
            </Button>
          )}
        </div>
      )}
      {!canChat && <p className="type-caption text-text-muted m-0">{t('linkNoWindow')}</p>}
      <ErrorText error={error} />
    </div>
  );
}
