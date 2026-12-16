/**
 * «Todos los cursos» en `/aprender` (14/12, Cristian): el admin ve cada cohorte con contenido y la
 * abre en la vista de estudiante. «Ver como estudiante» de la cohorte y del programa llegan aquí
 * por su ancla (`#curso-…`, `#programa-…`). Server Component; abrir es `PreviewOpenButton`.
 */

import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ArrowRight } from '@/components/atoms/icon';
import { Button } from '@/components/atoms/button';
import { PageSection } from '@/components/templates/page';
import type { PreviewProgram } from '@/features/cohorts/server/preview.service';
import { PreviewOpenButton } from './preview-open-button';

export async function PreviewCatalog({ programs }: { programs: PreviewProgram[] }) {
  const t = await getTranslations('learn.previewCatalog');
  return (
    <PageSection id="todos-los-cursos" title={t('title')} description={t('hint')}>
      {programs.length === 0 ? (
        <p className="type-body text-text-muted m-0">{t('empty')}</p>
      ) : (
        <div className="space-y-6">
          {programs.map((program) => (
            <section
              key={program.id}
              id={`programa-${program.id}`}
              aria-labelledby={`programa-${program.id}-titulo`}
              className="scroll-mt-24 space-y-2"
            >
              <h3 id={`programa-${program.id}-titulo`} className="type-body-emphasis text-text m-0">
                {program.name}
              </h3>
              <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
                {program.cohorts.map((cohort) => {
                  const label = `${cohort.code} — ${cohort.name}`;
                  return (
                    <li
                      key={cohort.id}
                      id={`curso-${cohort.id}`}
                      className="bg-surface-base border-border-muted rounded-card elevation-resting target:border-accent-base flex scroll-mt-24 items-center justify-between gap-3 border p-4"
                    >
                      <span className="type-body text-text min-w-0">{label}</span>
                      {cohort.enrollmentId ? (
                        <Button asChild variant="secondary">
                          <Link
                            href={`/aprender/curso/${cohort.enrollmentId}`}
                            aria-label={t('continueLabel', { cohort: label })}
                          >
                            {t('continue')}
                            <ArrowRight aria-hidden className="size-4" />
                          </Link>
                        </Button>
                      ) : (
                        <PreviewOpenButton cohortId={cohort.id} label={label} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </PageSection>
  );
}
