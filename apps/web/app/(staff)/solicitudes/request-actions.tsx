'use client';

/**
 * Las acciones de una fila de `/solicitudes` (6/10). Hacer lo pedido usa los mismos caminos que
 * la ficha —la hoja de matrícula, el PUT de habilitación— y la solicitud se cierra sola; aquí
 * solo se descarta a mano. «Link de pago» (1/12) cobra el componente con Bold.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CreditCard, LockOpen, RotateCcw } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { useAnnounce } from '@/lib/a11y/announce';
import { apiErrorText } from '@/lib/http/api-error-text';

function useSend() {
  const router = useRouter();
  const { announce } = useAnnounce();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (url: string, method: 'PUT' | 'PATCH', body: unknown, ok: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(apiErrorText(payload, 'No se pudo completar la acción.'));
        return false;
      }
      announce(ok);
      router.refresh();
      return true;
    } catch {
      setError('No se pudo completar la acción.');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, send };
}

/** Habilitar en un clic, sin fechas; con fechas, desde la ficha de la matrícula. */
export function UnlockAction({
  enrollmentId,
  moduleId,
  moduleName,
}: {
  enrollmentId: string;
  moduleId: string;
  moduleName: string;
}) {
  const t = useTranslations('requests.actions');
  const { busy, error, send } = useSend();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        loading={busy}
        onClick={() =>
          void send(
            `/api/cohorts/enrollments/${enrollmentId}/modules/${moduleId}`,
            'PUT',
            { unlocked: true },
            t('unlocked', { module: moduleName })
          )
        }
      >
        <LockOpen aria-hidden className="size-4 shrink-0" />
        {t('unlock')}
        <span className="sr-only"> {moduleName}</span>
      </Button>
      {error && (
        <span role="alert" className="type-caption text-status-error-base">
          {error}
        </span>
      )}
    </span>
  );
}

/** Otra oportunidad en el examen (5/11): suma un intento y avisa al estudiante. */
export function GrantAttemptAction({ requestId, title }: { requestId: string; title: string }) {
  const t = useTranslations('requests.actions');
  const { busy, error, send } = useSend();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        loading={busy}
        onClick={() =>
          void send(
            `/api/access-requests/${requestId}`,
            'PATCH',
            { action: 'grant' },
            t('granted', { title })
          )
        }
      >
        <RotateCcw aria-hidden className="size-4 shrink-0" />
        {t('grant')}
        <span className="sr-only"> {title}</span>
      </Button>
      {error && (
        <span role="alert" className="type-caption text-status-error-base">
          {error}
        </span>
      )}
    </span>
  );
}

/** Descartar pide confirmación en línea, como archivar en Programas: un segundo botón. */
export function DismissAction({ requestId, label }: { requestId: string; label: string }) {
  const t = useTranslations('requests.actions');
  const { busy, error, send } = useSend();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button type="button" variant="quiet" onClick={() => setConfirming(true)}>
        {t('dismiss')}
        <span className="sr-only"> {label}</span>
      </Button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        loading={busy}
        onClick={() =>
          void send(
            `/api/access-requests/${requestId}`,
            'PATCH',
            { action: 'dismiss' },
            t('dismissed')
          )
        }
      >
        {t('confirmDismiss')}
      </Button>
      <Button type="button" variant="quiet" onClick={() => setConfirming(false)}>
        {t('cancel')}
      </Button>
      {error && (
        <span role="alert" className="type-caption text-status-error-base">
          {error}
        </span>
      )}
    </span>
  );
}

/** «Link de pago» (1/12): el componente de la solicitud, por correo o para copiarlo al chat. */
export function PaymentLinkAction({ requestId, amount }: { requestId: string; amount: string }) {
  const t = useTranslations('requests.actions');
  const { announce } = useAnnounce();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'email' | 'chat' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ text: string; url: string | null } | null>(null);

  const send = async (delivery: 'email' | 'chat') => {
    setBusy(delivery);
    setError(null);
    setDone(null);
    try {
      const res = await fetch(`/api/access-requests/${requestId}/payment-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delivery }),
      });
      const payload = await res.json().catch(() => null);
      const url = (payload?.data as { url?: string } | undefined)?.url;
      if (!res.ok || !url) {
        setError(apiErrorText(payload, 'No se pudo crear el link de pago.'));
        return;
      }
      if (delivery === 'email') {
        setDone({ text: t('emailSent', { amount }), url: null });
        announce(t('emailSent', { amount }));
        return;
      }
      // Sin permiso de portapapeles el link queda en pantalla para copiarlo a mano.
      const copied = await navigator.clipboard.writeText(url).then(
        () => true,
        () => false
      );
      setDone({ text: copied ? t('copied') : t('linkReady', { amount }), url });
      if (copied) announce(t('copied'));
    } catch {
      setError('No se pudo crear el link de pago.');
    } finally {
      setBusy(null);
    }
  };

  if (!open) {
    return (
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        <CreditCard aria-hidden className="size-4 shrink-0" />
        {t('paymentLink', { amount })}
      </Button>
    );
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <span className="inline-flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          loading={busy === 'email'}
          disabled={busy !== null}
          onClick={() => void send('email')}
        >
          {t('sendEmail')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          loading={busy === 'chat'}
          disabled={busy !== null}
          onClick={() => void send('chat')}
        >
          {t('copyLink')}
        </Button>
        <Button type="button" variant="quiet" onClick={() => setOpen(false)}>
          {t('cancel')}
        </Button>
      </span>
      {done && (
        <span role="status" className="type-caption text-text-muted">
          {done.text}
          {done.url && (
            <input
              readOnly
              value={done.url}
              aria-label={t('linkReady', { amount })}
              onFocus={(e) => e.currentTarget.select()}
              className="border-border bg-surface type-caption mt-1 block w-full max-w-xs rounded-[4px] border px-2 py-1"
            />
          )}
        </span>
      )}
      {error && (
        <span role="alert" className="type-caption text-status-error-base">
          {error}
        </span>
      )}
    </span>
  );
}
