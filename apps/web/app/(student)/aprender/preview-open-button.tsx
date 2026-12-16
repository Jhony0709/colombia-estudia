'use client';

/** «Abrir» un curso en la vista de estudiante (14/12): crea la matrícula de prueba y va a ella. */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Eye } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { useToast } from '@/components/organisms/toaster';
import { openStudentPreview } from '@/lib/preview/student-preview';

export function PreviewOpenButton({ cohortId, label }: { cohortId: string; label: string }) {
  const t = useTranslations('learn.previewCatalog');
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const open = async () => {
    setBusy(true);
    const result = await openStudentPreview(cohortId, t('error'));
    if ('href' in result) {
      router.push(result.href);
      return;
    }
    setBusy(false);
    toast({ severity: 'error', title: result.error, key: 'preview-open' });
  };

  return (
    <Button
      type="button"
      variant="secondary"
      loading={busy}
      aria-label={t('openLabel', { cohort: label })}
      onClick={() => void open()}
    >
      <Eye aria-hidden className="size-4" />
      {t('open')}
    </Button>
  );
}
