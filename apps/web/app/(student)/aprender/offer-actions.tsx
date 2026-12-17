'use client';

/**
 * Las acciones de «Tu bachillerato» (17/12): elegir el grado, pagar el siguiente componente o
 * hablar con un tutor por WhatsApp con el mensaje ya escrito.
 */

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Select } from '@fluxus-ui/ui/react';
import { MessageCircle } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { Alert } from '@/components/atoms/alert';
import { apiErrorText } from '@/lib/http/api-error-text';
import { APPROVED_GRADES } from '@/features/people/entry-route';

export function GradePicker({ initialGrade }: { initialGrade: number | null }) {
  const t = useTranslations('learn.keepLearning.continue');
  const to = useTranslations('learn.offer');
  const router = useRouter();
  const id = useId();
  const [grade, setGrade] = useState(initialGrade === null ? '' : String(initialGrade));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/learn/continue', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lastApprovedGrade: Number(grade) }),
      });
      if (!res.ok) throw new Error('grade');
      router.refresh();
    } catch {
      setError(t('error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <label htmlFor={id} className="type-body-emphasis text-text block">
        {t('label')}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full max-w-[16rem]">
          <Select
            id={id}
            name="lastApprovedGrade"
            size="md"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
          >
            <option value="" disabled>
              {t('placeholder')}
            </option>
            {APPROVED_GRADES.map((g) => (
              <option key={g} value={String(g)}>
                {t(`grades.${g}`)}
              </option>
            ))}
          </Select>
        </div>
        <Button type="button" loading={busy} disabled={grade === ''} onClick={() => void save()}>
          {to('save')}
        </Button>
      </div>
      {error && <Alert severity="error">{error}</Alert>}
    </div>
  );
}

export function NextActions({
  grade,
  price,
  name,
}: {
  grade: number;
  /** Ya con formato; nulo si no se paga en línea. */
  price: string | null;
  name: string;
}) {
  const t = useTranslations('learn.offer');
  const tc = useTranslations('learn.keepLearning.continue');
  const [busy, setBusy] = useState<'pay' | 'tutor' | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const pay = async () => {
    setBusy('pay');
    setNotice(null);
    try {
      const res = await fetch('/api/learn/continue/pay', { method: 'POST' });
      const payload = (await res.json().catch(() => null)) as { data?: { url: string } } | null;
      if (!res.ok || !payload?.data) {
        setNotice({ ok: false, text: apiErrorText(payload, t('payError')) });
        setBusy(null);
        return;
      }
      window.location.href = payload.data.url;
    } catch {
      setNotice({ ok: false, text: t('payError') });
      setBusy(null);
    }
  };

  const tutor = async () => {
    setBusy('tutor');
    setNotice(null);
    // La pestaña se abre en el clic: después de esperar al servidor el navegador la bloquearía.
    const tab = window.open('', '_blank');
    try {
      const res = await fetch('/api/learn/continue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lastApprovedGrade: grade }),
      });
      const payload = (await res.json().catch(() => null)) as {
        data?: { whatsapp: string | null };
      } | null;
      if (!res.ok || !payload?.data) throw new Error('continue');
      const url = payload.data.whatsapp;
      if (url) {
        if (tab) tab.location.href = url;
        else window.location.href = url;
        setNotice({ ok: true, text: tc('sent') });
      } else {
        tab?.close();
        setNotice({ ok: true, text: tc('noWhatsapp') });
      }
    } catch {
      tab?.close();
      setNotice({ ok: false, text: tc('error') });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {price && (
          <Button
            type="button"
            loading={busy === 'pay'}
            disabled={busy !== null}
            aria-label={t('payLabel', { amount: price, name })}
            onClick={() => void pay()}
          >
            {t('pay', { amount: price })}
          </Button>
        )}
        <Button
          type="button"
          variant={price ? 'secondary' : 'primary'}
          loading={busy === 'tutor'}
          disabled={busy !== null}
          onClick={() => void tutor()}
        >
          <MessageCircle aria-hidden className="size-4 shrink-0" />
          {t('tutor')}
        </Button>
      </div>
      {notice && <Alert severity={notice.ok ? 'success' : 'error'}>{notice.text}</Alert>}
    </div>
  );
}
