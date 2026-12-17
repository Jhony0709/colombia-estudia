'use client';

/**
 * «Seguir con mi bachillerato» en el héroe de «Terminaste» (17/12): elige su último grado, ve su
 * ruta y abre WhatsApp con el mensaje para el tutor (`POST /api/learn/continue`).
 */

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Select } from '@fluxus-ui/ui/react';
import { MessageCircle } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { APPROVED_GRADES, entryRouteOf } from '@/features/people/entry-route';

export function ContinueForm({ initialGrade }: { initialGrade: number | null }) {
  const t = useTranslations('learn.keepLearning.continue');
  const id = useId();
  const [grade, setGrade] = useState(initialGrade === null ? '' : String(initialGrade));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const route = grade === '' ? null : entryRouteOf(Number(grade));

  const send = async () => {
    if (grade === '') return;
    setBusy(true);
    setNotice(null);
    // La pestaña se abre en el clic: después de esperar al servidor el navegador la bloquearía.
    const tab = window.open('', '_blank');
    try {
      const res = await fetch('/api/learn/continue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lastApprovedGrade: Number(grade) }),
      });
      const payload = (await res.json().catch(() => null)) as {
        data?: { whatsapp: string | null };
      } | null;
      if (!res.ok || !payload?.data) throw new Error('continue');
      const url = payload.data.whatsapp;
      if (url) {
        if (tab) tab.location.href = url;
        else window.location.href = url;
        setNotice(t('sent'));
      } else {
        tab?.close();
        setNotice(t('noWhatsapp'));
      }
    } catch {
      tab?.close();
      setNotice(t('error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <label htmlFor={id} className="type-body-emphasis block">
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
        <Button
          type="button"
          size="lg"
          variant="secondary"
          loading={busy}
          disabled={grade === ''}
          onClick={() => void send()}
        >
          <MessageCircle aria-hidden className="size-4 shrink-0" />
          {t('submit')}
        </Button>
      </div>
      <p className="type-body m-0 opacity-90" aria-live="polite">
        {notice ??
          (route ? t('route', { start: route.startGrade, count: route.components }) : t('hint'))}
      </p>
    </div>
  );
}
