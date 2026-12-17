/**
 * «Tu bachillerato» (17/12, Jhonny): para quien aún no lo cursa, los componentes de su ruta según
 * su último grado, bloqueados; el siguiente con «Pagar» y «Hablar con un tutor».
 */

import { getFormatter, getTranslations } from 'next-intl/server';
import { Lock } from '@/components/atoms/icon';
import { PageSection } from '@/components/templates/page';
import type { BachilleratoOffer as Offer } from '@/features/learn/server/continue.service';
import { GradePicker, NextActions } from './offer-actions';

export async function BachilleratoOffer({ offer }: { offer: Offer }) {
  const [t, format] = await Promise.all([getTranslations('learn.offer'), getFormatter()]);
  const { route, lastApprovedGrade: grade } = offer;
  const price =
    offer.price === null
      ? null
      : format.number(offer.price, {
          style: 'currency',
          currency: 'COP',
          maximumFractionDigits: 0,
        });

  return (
    <PageSection
      id="tu-bachillerato"
      title={t('title')}
      description={route ? t('description') : t('noGrade')}
    >
      {!route || grade === null ? (
        <div className="bg-surface-base border-border-muted rounded-card border p-4">
          <GradePicker initialGrade={null} />
        </div>
      ) : (
        <div className="space-y-4">
          <p className="type-body text-text m-0">
            {t('route', { grade, start: route.startGrade, count: route.components })}
          </p>
          {offer.payBlock && offer.payBlock !== 'NO_PRICE' && (
            <p className="type-body text-text-muted m-0">{t(`payBlock.${offer.payBlock}`)}</p>
          )}
          <ol className="m-0 grid list-none gap-3 p-0">
            {offer.components.map((c, index) => (
              <li
                key={c.id}
                className="bg-surface-base border-border-muted rounded-card space-y-3 border p-4"
              >
                <div className="flex items-start gap-3">
                  <Lock aria-hidden className="text-text-muted mt-0.5 size-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="type-overline text-text-muted m-0 uppercase">
                      {t('component', { position: c.position })} · {t('locked')}
                    </p>
                    <p className="type-body-emphasis text-text m-0">{c.name}</p>
                  </div>
                </div>
                {index === 0 ? (
                  <NextActions grade={grade} price={price} name={c.name} />
                ) : (
                  <p className="type-caption text-text-muted m-0">
                    {t('afterPrevious', { position: offer.components[index - 1]!.position })}
                  </p>
                )}
              </li>
            ))}
          </ol>
          <details className="type-body text-text">
            <summary className="text-text-link min-h-touch inline-flex cursor-pointer items-center underline underline-offset-4">
              {t('change')}
            </summary>
            <div className="pt-3">
              <GradePicker initialGrade={grade} />
            </div>
          </details>
        </div>
      )}
    </PageSection>
  );
}
