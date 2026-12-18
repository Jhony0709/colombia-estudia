'use client';

/**
 * Nota de voz desde la barra de escribir (18/12, Kris): graba al abrirse, como en WhatsApp Web;
 * descartar o enviar. Tope de 3 minutos. SSOT: features/messaging/voice-note.ts.
 */

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Send, Trash2 } from '@/components/atoms/icon';
import { useAnnounce } from '@/lib/a11y/announce';
import { apiErrorText } from '@/lib/http/api-error-text';
import {
  VOICE_NOTE_BITS_PER_SECOND,
  VOICE_NOTE_MAX_SECONDS,
  pickRecordingType,
} from '@/features/messaging/voice-note';

/** El formato que graba este navegador; nulo si no hay grabadora o ninguno sirve. */
export function useRecordingType(): string | null {
  const [type, setType] = useState<string | null>(null);
  useEffect(() => {
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    setType(pickRecordingType((t) => MediaRecorder.isTypeSupported(t)));
  }, []);
  return type;
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function VoiceRecorder({
  conversationId,
  type,
  replyToId,
  onClose,
  onSent,
}: {
  conversationId: string;
  type: string;
  replyToId: string | null;
  onClose: () => void;
  onSent: () => void;
}) {
  const t = useTranslations('messaging.actions.voice');
  const router = useRouter();
  const { announce } = useAnnounce();
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stopped = useRef<Promise<void> | null>(null);
  const [state, setState] = useState<'starting' | 'recording' | 'stopped' | 'sending'>('starting');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const discard = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    void (async () => {
      try {
        // Mono: WhatsApp solo muestra como nota de voz el Opus de un canal.
        stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      } catch {
        if (!cancelled) setError(t('denied'));
        return;
      }
      if (cancelled) return stream.getTracks().forEach((track) => track.stop());
      const rec = new MediaRecorder(stream, {
        mimeType: type,
        audioBitsPerSecond: VOICE_NOTE_BITS_PER_SECOND,
      });
      rec.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
      stopped.current = new Promise((resolve) => {
        rec.onstop = () => {
          stream?.getTracks().forEach((track) => track.stop());
          clearInterval(timer);
          resolve();
        };
      });
      recorder.current = rec;
      rec.start(1000);
      const started = Date.now();
      setState('recording');
      announce(t('recording'));
      discard.current?.focus();
      timer = setInterval(() => {
        const elapsed = (Date.now() - started) / 1000;
        setSeconds(Math.min(elapsed, VOICE_NOTE_MAX_SECONDS));
        if (elapsed >= VOICE_NOTE_MAX_SECONDS && rec.state === 'recording') {
          rec.stop();
          setState('stopped');
          announce(t('limit'));
        }
      }, 250);
    })();
    return () => {
      cancelled = true;
      clearInterval(timer);
      if (recorder.current?.state === 'recording') recorder.current.stop();
      stream?.getTracks().forEach((track) => track.stop());
    };
    // Graba una vez al abrirse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cancel = () => {
    if (recorder.current?.state === 'recording') recorder.current.stop();
    announce(t('discarded'));
    onClose();
  };

  const send = async () => {
    const rec = recorder.current;
    if (!rec) return;
    setState('sending');
    setError(null);
    if (rec.state === 'recording') rec.stop();
    await stopped.current;
    const blob = new Blob(chunks.current, { type: rec.mimeType || type });
    try {
      const query = replyToId ? `?replyToId=${encodeURIComponent(replyToId)}` : '';
      const res = await fetch(`/api/conversations/${conversationId}/messages/audio${query}`, {
        method: 'POST',
        headers: { 'Content-Type': blob.type },
        body: blob,
      });
      if (!res.ok) {
        setError(apiErrorText(await res.json().catch(() => null), t('error')));
        setState('stopped');
        return;
      }
      announce(t('sent'));
      router.refresh();
      onSent();
    } catch {
      setError(t('error'));
      setState('stopped');
    }
  };

  const iconButton =
    'rounded-full inline-flex size-11 shrink-0 items-center justify-center disabled:opacity-50';

  return (
    <div className="space-y-2">
      <div className="bg-surface-base border-border rounded-card flex items-center gap-2 border p-1">
        <button
          ref={discard}
          type="button"
          onClick={cancel}
          disabled={state === 'sending'}
          aria-label={t('discard')}
          title={t('discard')}
          className={`${iconButton} text-text-muted hover:bg-surface-sunken hover:text-text`}
        >
          <Trash2 aria-hidden className="size-5" />
        </button>
        <span className="flex flex-1 items-center gap-2 px-2">
          {state === 'recording' && (
            <span
              aria-hidden
              className="bg-status-error-base size-2.5 rounded-full motion-safe:animate-pulse"
            />
          )}
          <span className="type-body text-text tabular-nums">
            <span className="sr-only">{t('elapsed')}: </span>
            {clock(seconds)}
          </span>
          {state === 'recording' && (
            <span className="type-caption text-text-muted">{t('recording')}</span>
          )}
        </span>
        <button
          type="button"
          onClick={() => void send()}
          disabled={state === 'starting' || state === 'sending' || error === t('denied')}
          aria-busy={state === 'sending' || undefined}
          aria-label={t('send')}
          title={t('send')}
          className={`${iconButton} bg-accent-base text-text-on-accent hover:bg-accent-hover`}
        >
          <Send aria-hidden className="size-5" />
        </button>
      </div>
      {state === 'stopped' && seconds >= VOICE_NOTE_MAX_SECONDS && !error && (
        <p className="type-caption text-text-muted m-0">{t('limit')}</p>
      )}
      {error && (
        <p role="alert" className="type-caption text-status-error-base m-0">
          {error}
        </p>
      )}
    </div>
  );
}
