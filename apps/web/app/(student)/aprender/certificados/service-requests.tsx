'use client';
/**
 * Trámites con pago en `/aprender/certificados` (14/12): pedir el certificado de estudios o el
 * grado y seguir cada solicitud por su código hasta que el equipo la entrega. Pagar es el mismo
 * botón de «Mi cuenta», contra la ruta del trámite.
 */
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { Steps } from '@fluxus-ui/ui/react';
import { Badge } from '@fluxus-ui/ui/markup';
import { Button } from '@/components/atoms/button';
import { Alert } from '@/components/atoms/alert';
import { FormField, FormInput, FormTextarea } from '@/components/atoms/form-field';
import { Sheet } from '@/components/organisms/sheet';
import { PayButton } from '@/features/billing/components/pay-button';
import { useAnnounce } from '@/lib/a11y/announce';
import { apiErrorText } from '@/lib/http/api-error-text';

export interface MyServiceRequest {
  id: string;
  code: string;
  kind: 'STUDY_CERTIFICATE' | 'GRADUATION';
  status: 'AWAITING_PAYMENT' | 'PAID' | 'DELIVERED' | 'CANCELLED';
  amount: number;
  payable: boolean;
  pending: number;
  expiresAt: string | null;
  createdAt: string;
  paidAt: string | null;
  deliveredAt: string | null;
  cancelReason: string | null;
}

function useCreate() {
  const t = useTranslations('learn.certificates.procedures');
  const router = useRouter();
  const { announce } = useAnnounce();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const create = async (body: Record<string, string>) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/learn/service-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = (await res.json().catch(() => null)) as {
        data?: { code: string };
      } | null;
      if (!res.ok || !payload?.data) {
        setError(apiErrorText(payload, t('error')));
        return false;
      }
      announce(t('created', { code: payload.data.code }));
      router.refresh();
      return true;
    } catch {
      setError(t('error'));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, create };
}

/** «Pedir certificado de estudios»: lugar de expedición y motivo. */
export function StudyCertificateRequest() {
  const t = useTranslations('learn.certificates.study');
  const { busy, error, create } = useCreate();
  const [open, setOpen] = useState(false);
  const [documentPlace, setDocumentPlace] = useState('');
  const [reason, setReason] = useState('');
  const ready = documentPlace.trim().length >= 2 && reason.trim().length >= 3;

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ready) return;
    const ok = await create({
      kind: 'STUDY_CERTIFICATE',
      documentPlace: documentPlace.trim(),
      reason: reason.trim(),
    });
    if (ok) setOpen(false);
  };

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t('cta')}
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={t('title')}>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <FormField label={t('documentPlace')} name="documentPlace" required>
            <FormInput
              name="documentPlace"
              value={documentPlace}
              maxLength={120}
              onChange={(e) => setDocumentPlace(e.target.value)}
              required
            />
          </FormField>
          <FormField label={t('reason')} name="reason" required>
            <FormTextarea
              name="reason"
              rows={3}
              maxLength={500}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormField>
          {error && <Alert severity="error">{error}</Alert>}
          <div className="flex gap-2">
            <Button type="submit" loading={busy} disabled={!ready}>
              {t('send')}
            </Button>
            <Button variant="quiet" onClick={() => setOpen(false)} disabled={busy}>
              {t('cancel')}
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

/** «Pedir el grado»: sin datos que llenar, un clic. */
export function GraduationRequest() {
  const t = useTranslations('learn.certificates.graduation');
  const { busy, error, create } = useCreate();
  return (
    <div className="space-y-2">
      <Button
        variant="secondary"
        loading={busy}
        onClick={() => void create({ kind: 'GRADUATION' })}
      >
        {t('cta')}
      </Button>
      {error && <Alert severity="error">{error}</Alert>}
    </div>
  );
}

const STEP_KEYS = ['requested', 'paid', 'delivered'] as const;

/** Cada trámite con su código, en qué va y, si espera el pago, cómo pagarlo. */
export function MyServiceRequests({ rows }: { rows: MyServiceRequest[] }) {
  const t = useTranslations('learn.certificates.procedures');
  const format = useFormatter();
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { day: 'numeric', month: 'long', year: 'numeric' });
  const cop = (n: number) =>
    format.number(n, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

  return (
    <ul className="m-0 list-none space-y-4 p-0">
      {rows.map((row) => {
        const cancelled = row.status === 'CANCELLED';
        const reached = { AWAITING_PAYMENT: 0, PAID: 1, DELIVERED: 2, CANCELLED: -1 }[row.status];
        const meta = {
          requested: date(row.createdAt),
          paid: row.paidAt ? date(row.paidAt) : null,
          delivered: row.deliveredAt ? date(row.deliveredAt) : null,
        };
        return (
          <li
            key={row.id}
            className="border-border-muted rounded-card bg-surface-base space-y-3 border p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="type-label text-text m-0">
                {t(`kind.${row.kind}`)} · <span className="font-mono">{row.code}</span>
              </p>
              <Badge tone={cancelled ? 'neutral' : row.status === 'DELIVERED' ? 'success' : 'info'}>
                {t(`status.${row.status}`)}
              </Badge>
            </div>
            {cancelled ? (
              <p className="type-body text-text-muted m-0">
                {t('cancelled', { reason: row.cancelReason ?? '' })}
              </p>
            ) : (
              <Steps
                label={t('stepsLabel', { code: row.code })}
                current={reached >= 2 ? null : STEP_KEYS[reached + 1]}
                items={STEP_KEYS.map((key, i) => ({
                  key,
                  label: t(`steps.${key}`),
                  meta: meta[key] ?? undefined,
                  state: i <= reached ? ('done' as const) : ('todo' as const),
                }))}
              />
            )}
            {row.status === 'AWAITING_PAYMENT' &&
              (row.payable && row.pending > 0 ? (
                <div className="space-y-2">
                  <p className="type-body text-text m-0">
                    {row.expiresAt
                      ? t('payBy', { amount: cop(row.pending), date: date(row.expiresAt) })
                      : t('pay', { amount: cop(row.pending) })}
                  </p>
                  <PayButton endpoint={`/api/learn/service-requests/${row.id}/pay`} />
                </div>
              ) : (
                <p className="type-body text-text-muted m-0">
                  {t('managed', { amount: cop(row.amount) })}
                </p>
              ))}
          </li>
        );
      })}
    </ul>
  );
}
