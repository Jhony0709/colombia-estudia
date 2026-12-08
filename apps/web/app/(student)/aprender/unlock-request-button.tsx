'use client';

/**
 * «Pedir que lo habiliten» (6/10): el siguiente componente de la ruta espera a operación; el
 * estudiante lo pide desde aquí en vez de escribir por fuera. Deja una solicitud en
 * `/solicitudes` y se cierra sola cuando lo habilitan (el aviso `module_unlocked` ya existe).
 * Con `payAmount` (1/12) puede marcar «Quiero pagar en línea»: va a Bold y, pagado, se abre solo.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { Checkbox } from '@fluxus-ui/ui/react';
import { CircleCheck, CreditCard, LockOpen } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { useAnnounce } from '@/lib/a11y/announce';
import { apiErrorText } from '@/lib/http/api-error-text';
import { cn } from '@/lib/utils';

export function UnlockRequestButton({
  enrollmentId,
  moduleId,
  moduleName,
  requestedAt,
  payAmount = null,
  tone = 'default',
}: {
  enrollmentId: string;
  moduleId: string;
  moduleName: string;
  /** ISO: ya lo pidió y sigue sin resolver. */
  requestedAt: string | null;
  /** Lo que cuesta pagarlo en línea (`componentOffer`); `null` si no se ofrece. */
  payAmount?: number | null;
  /** Sobre el azul del héroe. */
  tone?: 'default' | 'on-accent';
}) {
  const t = useTranslations('learn.unlockRequest');
  const format = useFormatter();
  const { announce } = useAnnounce();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState<string | null>(requestedAt);
  const [error, setError] = useState<string | null>(null);
  const [pay, setPay] = useState(false);
  const amount =
    payAmount === null
      ? null
      : format.number(payAmount, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

  const request = async (withPay: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/learn/enrollments/${enrollmentId}/modules/${moduleId}/request`,
        withPay
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ pay: true }),
            }
          : { method: 'POST' }
      );
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(apiErrorText(payload, t('error')));
        return;
      }
      const data = payload?.data as
        { requestedAt?: string; payUrl?: string | null; payError?: string | null } | undefined;
      if (data?.payUrl) {
        window.location.assign(data.payUrl);
        return;
      }
      setAt(data?.requestedAt ?? new Date().toISOString());
      if (data?.payError) setError(t('payError', { reason: data.payError }));
      announce(t('done', { module: moduleName }));
      // El héroe y la ruta pueden mostrar el mismo componente: que los dos digan «Lo pediste».
      router.refresh();
    } catch {
      setError(t('error'));
    } finally {
      setBusy(false);
    }
  };

  const muted = tone === 'on-accent' ? 'opacity-90' : 'text-text-muted';

  const errorAlert = error && (
    <p
      role="alert"
      className={cn('type-caption m-0', tone === 'default' && 'text-status-error-base')}
    >
      {error}
    </p>
  );

  if (at) {
    return (
      <div className="motion-enter space-y-2">
        <p className={cn('type-caption m-0 flex items-start gap-2', muted)}>
          <CircleCheck
            aria-hidden
            className={cn('size-4 shrink-0', tone === 'default' && 'text-status-success-base')}
          />
          {t('requestedOn', {
            date: new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long' }).format(
              new Date(at)
            ),
          })}
        </p>
        {/* Ya lo pidió: todavía puede pagarlo en línea y no esperar. */}
        {amount && (
          <Button
            type="button"
            variant="secondary"
            loading={busy}
            onClick={() => void request(true)}
          >
            <CreditCard aria-hidden className="size-4 shrink-0" />
            {t('payNow', { amount })}
            <span className="sr-only"> {moduleName}</span>
          </Button>
        )}
        {errorAlert}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {amount && (
        <div className="space-y-1">
          <Checkbox
            checked={pay}
            onChange={(e) => setPay(e.target.checked)}
            aria-describedby={`pay-hint-${moduleId}`}
            // Sobre el acento del héroe: texto blanco y la casilla marcada en blanco con la marca azul.
            className={cn(
              'type-body',
              tone === 'on-accent' &&
                'text-text-on-accent [--fx-accent:var(--text-on-accent)] [--fx-text-on-accent:var(--accent-base)]'
            )}
          >
            {t('payLabel', { amount })}
          </Checkbox>
          <p id={`pay-hint-${moduleId}`} className={cn('type-caption m-0', muted)}>
            {t('payHint')}
          </p>
        </div>
      )}
      <Button
        type="button"
        variant="secondary"
        loading={busy}
        onClick={() => void request(amount !== null && pay)}
      >
        {amount && pay ? (
          <CreditCard aria-hidden className="size-4 shrink-0" />
        ) : (
          <LockOpen aria-hidden className="size-4 shrink-0" />
        )}
        {amount && pay ? t('ctaPay') : t('cta')}
        <span className="sr-only"> {moduleName}</span>
      </Button>
      {errorAlert}
    </div>
  );
}
