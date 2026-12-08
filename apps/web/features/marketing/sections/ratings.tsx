import { getFormatter, getTranslations } from 'next-intl/server';
import { SiteContainer } from '../site-container';
import { Reveal } from '../motion/Reveal';
import type { PublicRating } from '@/features/feedback/server/public-rating.service';

/**
 * Lo que opinan quienes estudian (6/12): el promedio real de la encuesta de cada etapa, con
 * cuántas respuestas lo forman, y las opiniones publicadas con autorización. Todo en el HTML del
 * servidor, para que se lea y se indexe sin JavaScript.
 */
export async function Ratings({ rating }: { rating: PublicRating }) {
  const t = await getTranslations('landing.ratings');
  const format = await getFormatter();
  const one = (n: number) =>
    format.number(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const rows = (['usefulness', 'understanding', 'clarity', 'support'] as const).filter(
    (key) => rating.scores[key] !== null
  );
  return (
    <section
      aria-labelledby="opiniones-title"
      className="bg-[var(--site-bg)] py-12 sm:py-16 lg:py-20"
    >
      <SiteContainer>
        <Reveal className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div className="space-y-3">
            <p className="site-eyebrow m-0">{t('eyebrow')}</p>
            <h2 id="opiniones-title" className="site-h2 m-0">
              {t('title')}
            </h2>
            <p className="site-body m-0">{t('source', { value: one(rating.average) })}</p>
          </div>
          <div className="space-y-5">
            <p className="m-0 flex items-center gap-3">
              {/* La cifra ya está en el texto de la izquierda: aquí es la vista rápida. */}
              <span aria-hidden="true" className="site-step-number">
                {one(rating.average)}
              </span>
              {/* Sin icono de estrella en Fluxus: el carácter, decorativo. */}
              <span aria-hidden="true" className="text-2xl tracking-widest text-[#b45309]">
                {'★'.repeat(Math.round(rating.average))}
                {'☆'.repeat(5 - Math.round(rating.average))}
              </span>
            </p>
            {/* Una fila por aspecto, con su barra (7/12): en dos columnas, la cifra partía en tres líneas. */}
            <dl className="site-card site-scores m-0 p-4 sm:p-5">
              {rows.map((key) => {
                const value = rating.scores[key]!;
                return (
                  <div key={key} className="site-score">
                    <dt className="site-body m-0">{t(`scores.${key}`)}</dt>
                    <dd className="m-0 font-semibold text-[var(--site-navy)]">
                      {t('score', { value: one(value) })}
                    </dd>
                    {/* SVG y no `style`: la CSP no admite estilos en línea. */}
                    <svg
                      aria-hidden="true"
                      className="site-score-bar"
                      viewBox="0 0 100 8"
                      preserveAspectRatio="none"
                    >
                      <rect width="100" height="8" rx="4" className="site-score-track" />
                      <rect
                        width={(value / 5) * 100}
                        height="8"
                        rx="4"
                        className="site-score-fill"
                      />
                    </svg>
                  </div>
                );
              })}
            </dl>
          </div>
        </Reveal>
        {rating.reviews.length > 0 && (
          <div className="mt-12 space-y-5">
            <div className="space-y-2">
              <h3 className="site-h3 m-0">{t('reviewsTitle')}</h3>
              <p className="site-body m-0">{t('reviewsNote')}</p>
            </div>
            <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {rating.reviews.map((review) => (
                <li key={review.id} className="site-card p-5">
                  <figure className="m-0 flex h-full flex-col gap-3">
                    <p className="m-0 text-sm text-[#b45309]">
                      <span aria-hidden="true">
                        {'★'.repeat(Math.round(review.rating))}
                        {'☆'.repeat(5 - Math.round(review.rating))}
                      </span>{' '}
                      <span className="sr-only">{t('score', { value: one(review.rating) })}</span>
                    </p>
                    <blockquote className="site-body m-0 flex-1">
                      <p className="m-0">«{review.text}»</p>
                    </blockquote>
                    <figcaption className="m-0 text-sm font-semibold text-[var(--site-navy)]">
                      {t('reviewBy', { name: review.author, module: review.moduleName })}
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        )}
      </SiteContainer>
    </section>
  );
}
