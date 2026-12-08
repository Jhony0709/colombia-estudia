'use client';

/**
 * Si una opinión sale en el sitio (6/12). Con `cohort.manage`: registrar la autorización que el
 * estudiante dio por escrito, publicarla o quitarla. Sin ella, solo el estado. Audita el servidor.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Badge } from '@fluxus-ui/ui/markup';
import { Button } from '@/components/atoms/button';
import { Alert } from '@/components/atoms/alert';
import { useAnnounce } from '@/lib/a11y/announce';
import { apiErrorText } from '@/lib/http/api-error-text';

type Action = 'consent' | 'withdraw' | 'publish' | 'unpublish';

export function PublicationActions({
  cohortId,
  feedbackId,
  personName,
  consented,
  consentByStaff,
  published,
  canManage,
}: {
  cohortId: string;
  feedbackId: string;
  personName: string;
  consented: boolean;
  consentByStaff: boolean;
  published: boolean;
  canManage: boolean;
}) {
  const t = useTranslations('feedbackReport.publication');
  const router = useRouter();
  const { announce } = useAnnounce();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: Action) => {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch(`/api/cohorts/${cohortId}/feedback/${feedbackId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) return setError(apiErrorText(payload, t('error')));
      announce(t(`done.${action}`, { name: personName }));
      setConfirming(false);
      router.refresh();
    } catch {
      setError(t('error'));
    } finally {
      setBusy(null);
    }
  };

  const status = published ? 'published' : consented ? 'consented' : 'none';

  return (
    <div className="space-y-2">
      <p className="type-caption text-text-muted m-0 flex flex-wrap items-center gap-2">
        <Badge tone={published ? 'success' : consented ? 'info' : 'neutral'}>
          {t(`status.${status}`)}
        </Badge>
        {consented && (consentByStaff ? t('byStaff') : t('byStudent'))}
      </p>
      {error && <Alert severity="error">{error}</Alert>}
      {canManage && confirming && (
        <div className="space-y-2">
          <p className="type-body text-text max-w-reading m-0">
            {t('confirmText', { name: personName })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button loading={busy === 'consent'} onClick={() => void run('consent')}>
              {t('confirm')}
            </Button>
            <Button variant="quiet" onClick={() => setConfirming(false)} disabled={busy !== null}>
              {t('cancel')}
            </Button>
          </div>
        </div>
      )}
      {canManage && !confirming && (
        <div className="flex flex-wrap gap-2">
          {!consented && (
            <Button
              variant="secondary"
              onClick={() => setConfirming(true)}
              aria-label={t('consentNamed', { name: personName })}
            >
              {t('consent')}
            </Button>
          )}
          {consented && !published && (
            <Button
              variant="secondary"
              loading={busy === 'publish'}
              onClick={() => void run('publish')}
              aria-label={t('publishNamed', { name: personName })}
            >
              {t('publish')}
            </Button>
          )}
          {published && (
            <Button
              variant="secondary"
              loading={busy === 'unpublish'}
              onClick={() => void run('unpublish')}
              aria-label={t('unpublishNamed', { name: personName })}
            >
              {t('unpublish')}
            </Button>
          )}
          {consented && (
            <Button
              variant="quiet"
              loading={busy === 'withdraw'}
              onClick={() => void run('withdraw')}
              aria-label={t('withdrawNamed', { name: personName })}
            >
              {t('withdraw')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
