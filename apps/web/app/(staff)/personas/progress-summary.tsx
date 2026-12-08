/**
 * El avance de una matrícula en pocas líneas (1/11): la ficha de la persona y la del chat. En
 * las listas (7/12), `compact`: la barra, el porcentaje y «En riesgo»; el componente y la última
 * actividad, en «Ver más». Las cifras las calcula `progressByEnrollment`.
 */

import { getFormatter, getTranslations } from 'next-intl/server';
import type { EnrollmentProgress } from '@/features/cohorts/server/progress.service';
import { Badge } from '@fluxus-ui/ui/markup';
import { ProgressBar } from '@/components/atoms/progress-bar';
import { SeeMore } from '@/components/molecules/see-more';

export async function ProgressSummary({
  progress,
  detail = false,
  compact,
}: {
  progress: EnrollmentProgress;
  /** En la ficha: cuestionarios y lo marcado a mano. */
  detail?: boolean;
  /** En una lista: lo básico y el resto en «Ver más»; el nombre distingue cada botón. */
  compact?: { name: string };
}) {
  const [t, format] = await Promise.all([getTranslations('people.progress'), getFormatter()]);
  const m = progress.currentModule;
  const moduleLine =
    m === null
      ? t('noLessons')
      : m.done
        ? t('done', { total: m.total })
        : t('module', { index: m.index, total: m.total, name: m.name });
  const activityLine = progress.lastActivityAt
    ? t('lastActivity', {
        date: format.dateTime(new Date(progress.lastActivityAt), { dateStyle: 'medium' }),
      })
    : t('noActivity');
  const risk = progress.atRisk && (
    <Badge tone="warning">
      {t('atRisk')}
      <span className="sr-only">: {t('atRiskHint')}</span>
    </Badge>
  );

  if (compact) {
    // Sin ancho mínimo en el teléfono: ahí la columna es estrecha y se parte.
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:min-w-36">
        <ProgressBar
          percent={progress.percent}
          label={t('label', { program: progress.programName })}
          className="block w-16"
        />
        <span className="type-caption text-text">
          {t('percentShort', { percent: progress.percent })}
        </span>
        {risk}
        <SeeMore
          label={
            <>
              {t('seeMore')}
              <span className="sr-only"> {t('seeMoreOf', { name: compact.name })}</span>
            </>
          }
        >
          <span className="text-text block">{moduleLine}</span>
          <span className="text-text-muted block">{activityLine}</span>
        </SeeMore>
      </span>
    );
  }

  return (
    <span className="block min-w-40 space-y-1">
      <span className="type-caption text-text line-clamp-1 block">{moduleLine}</span>
      <ProgressBar
        percent={progress.percent}
        label={t('label', { program: progress.programName })}
        className="block max-w-48"
      />
      <span className="type-caption text-text-muted flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>{t('percent', { percent: progress.percent })}</span>
        <span>{activityLine}</span>
        {risk}
      </span>
      {detail && (
        <span className="type-caption text-text-muted block">
          {t('assessments', {
            passed: progress.assessmentsPassed,
            taken: progress.assessmentsTaken,
          })}
          {progress.manualCompleted > 0 && (
            <> · {t('manual', { count: progress.manualCompleted })}</>
          )}
        </span>
      )}
    </span>
  );
}
