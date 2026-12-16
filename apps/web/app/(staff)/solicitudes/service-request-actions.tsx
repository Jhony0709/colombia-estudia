'use client';
/**
 * Las acciones de un trámite en `/solicitudes?seccion=tramites` (14/12): registrar el pago de uno
 * sin cuota, marcarlo entregado o cancelarlo (anula su cuota). Cobrarlo en línea es de cartera.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { useAnnounce } from '@/lib/a11y/announce';
import { apiErrorText } from '@/lib/http/api-error-text';

function usePost(requestId: string) {
  const t = useTranslations('requests.procedures');
  const router = useRouter();
  const { announce } = useAnnounce();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const post = async (action: 'paid' | 'deliver' | 'cancel', ok: string, body?: unknown) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/service-requests/${requestId}/${action}`, {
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
      return true;
    } catch {
      setError(t('error'));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, post };
}

export function ServiceRequestActions({
  requestId,
  code,
  status,
  payable,
  canMarkPaid,
}: {
  requestId: string;
  code: string;
  status: 'AWAITING_PAYMENT' | 'PAID';
  /** Tiene cuota: el pago se registra en cartera, no aquí. */
  payable: boolean;
  /** Quien mira tiene `billing.manage`. */
  canMarkPaid: boolean;
}) {
  const t = useTranslations('requests.procedures');
  const { busy, error, post } = usePost(requestId);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const canCancel = status === 'AWAITING_PAYMENT' || !payable;

  if (cancelling) {
    return (
      <div className="space-y-2">
        <Input
          aria-label={t('cancelReason', { code })}
          placeholder={t('cancelReasonPlaceholder')}
          value={reason}
          maxLength={300}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            loading={busy}
            disabled={reason.trim().length < 3}
            onClick={() =>
              void post('cancel', t('cancelledDone', { code }), { reason: reason.trim() })
            }
          >
            {t('confirmCancel')}
          </Button>
          <Button type="button" variant="quiet" onClick={() => setCancelling(false)}>
            {t('back')}
          </Button>
        </div>
        {error && (
          <p role="alert" className="type-caption text-status-error-base m-0">
            {error}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status === 'PAID' && (
          <Button
            type="button"
            variant="secondary"
            loading={busy}
            onClick={() => void post('deliver', t('deliveredDone', { code }))}
          >
            {t('deliver')}
            <span className="sr-only"> {code}</span>
          </Button>
        )}
        {status === 'AWAITING_PAYMENT' && !payable && canMarkPaid && (
          <Button
            type="button"
            variant="secondary"
            loading={busy}
            onClick={() => void post('paid', t('paidDone', { code }))}
          >
            {t('markPaid')}
            <span className="sr-only"> {code}</span>
          </Button>
        )}
        {canCancel && (
          <Button type="button" variant="quiet" disabled={busy} onClick={() => setCancelling(true)}>
            {t('cancel')}
            <span className="sr-only"> {code}</span>
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="type-caption text-status-error-base m-0">
          {error}
        </p>
      )}
    </div>
  );
}
