import type { ReactNode } from 'react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Clock3, MapPin, Users } from '@/components/atoms/icon';
import type { PublicRating } from '@/features/feedback/server/public-rating.service';
import { SiteContainer } from '../site-container';
import { PhotoMask } from '../brand/photo-mask';
import { AlbaWave } from '../brand/alba-wave';
import { Parallax } from '../motion/Parallax';

/**
 * Hero (ALBA, 5/10). Copy y beneficios a la izquierda (45 %), la foto en el arco de la marca a
 * la derecha (55 %), y las ondas del isotipo cerrando la sección por abajo: no hay línea recta
 * entre el hero y lo que sigue. En el teléfono: copy y CTA, foto, beneficios, ondas
 * (`.site-hero-grid`, site.css). En el teléfono los tres beneficios no se pintan (6/12): los
 * repite la sección siguiente y alargaban la primera pantalla.
 *
 * Movimiento (5/10): la entrada al cargar es CSS (`site.css`, «Hero»), no JavaScript: ocurre
 * con el primer pintado, sin esperar a hidratar, y no retrasa el LCP. Orden: cabecera, eyebrow,
 * título, entradilla, CTA, beneficios, foto (recorte de arriba abajo), ondas (cada capa desde un
 * eje). El parallax (foto, sol, ondas), solo en escritorio con ratón.
 *
 * El H1 empieza por «Bachillerato para adultos» (6/12, propuesta SEO): la búsqueda lo lee y se ve
 * como antes, en el estilo del eyebrow.
 *
 * 6/12 (portada A+B): la acción está en la primera pantalla. Encima del título, la calificación
 * real si la hay; la entradilla dice desde dónde sigues y cuánto cuesta; y en vez de dos botones
 * que bajaban por la página, `picker`: «¿Hasta qué grado llegaste?», que abre WhatsApp.
 */
export async function Hero({
  picker,
  modulePrice,
  rating = null,
  explainer = null,
}: {
  picker: ReactNode;
  modulePrice: string;
  rating?: PublicRating | null;
  /** «Explícame» sobre la foto (17/12), si ya está el video. */
  explainer?: ReactNode;
}) {
  const [t, format] = await Promise.all([getTranslations('landing.hero'), getFormatter()]);
  return (
    <section
      id="inicio"
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-[var(--site-bg)]"
    >
      <SiteContainer className="site-hero-grid relative pb-28 pt-4 sm:pb-36 sm:pt-8 lg:min-h-[44rem] lg:pb-44 lg:pt-14">
        <div className="site-hero-copy space-y-4 sm:space-y-5 lg:self-end">
          {rating && (
            <a href="#opiniones-title" className="site-proof">
              <span aria-hidden="true" className="site-proof-star">
                ★
              </span>
              {t('rating', {
                value: format.number(rating.average, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }),
              })}
            </a>
          )}
          <h1 id="hero-title" className="site-h1 m-0 outline-none" tabIndex={-1}>
            {/* Con espacios entre las partes: el texto del H1 no queda «adultosTu historia». */}
            <span className="site-eyebrow mb-3 block sm:mb-4">{t('eyebrow')}</span>{' '}
            <span className="block">{t('titleA')}</span>{' '}
            <span className="site-accent block">{t('titleB')}</span>
          </h1>
          <p className="site-lead m-0 max-w-[32rem]">{t('lead', { modulePrice })}</p>
          <div className="site-hero-ctas space-y-1">
            {picker}
            <a href="#como-funciona" className="site-link">
              {t('ctaSecondary')}
            </a>
          </div>
        </div>

        {/* En el teléfono (8/12) la foto baja hasta las ondas, como en escritorio, y lleva su sol. */}
        <div className="site-hero-visual relative max-sm:-mb-28 lg:-mb-40 lg:-mr-8 xl:-mr-16">
          {/* Un sol detrás del arco: el amanecer de la marca, sin texto ni contenido. */}
          <Parallax
            distance={-30}
            className="absolute -left-1 top-6 hidden max-sm:block lg:-left-6 lg:top-10 lg:block"
          >
            <span className="site-hero-sun block size-14 rounded-full bg-[var(--site-yellow)] lg:size-24" />
          </Parallax>
          <Parallax distance={40} decorative={false} className="lg:h-full">
            <PhotoMask
              id="home-hero"
              shape="arch"
              priority
              className="site-hero-photo aspect-auto h-72 w-full sm:h-[28rem] lg:h-full lg:min-h-[34rem]"
              sizes="(min-width: 1024px) 50vw, 100vw"
            />
          </Parallax>
          {explainer && <div className="site-hero-explain-wrap">{explainer}</div>}
        </div>

        <HeroBenefits label={t('benefitsLabel')} />
      </SiteContainer>

      {/* Un 4 % más ancha por cada lado: las capas entran en horizontal y no deben dejar hueco. */}
      <Parallax
        distance={20}
        className="site-hero-waves absolute -bottom-px left-[-4%] h-[6.5rem] w-[108%] sm:h-[8.5rem] lg:h-[12rem]"
      >
        <AlbaWave variant="hero" className="h-full" />
      </Parallax>
    </section>
  );
}

/** Tres beneficios en línea: icono, título y una frase. Sin tarjetas. */
async function HeroBenefits({ label }: { label: string }) {
  const t = await getTranslations('landing.hero.benefits');
  const items = [
    ['pace', Clock3],
    ['support', Users],
    ['anywhere', MapPin],
  ] as const;
  return (
    <ul
      aria-label={label}
      className="site-hero-benefits m-0 hidden list-none gap-5 p-0 sm:grid sm:grid-cols-3 sm:gap-6 lg:self-start"
    >
      {items.map(([key, Icon]) => (
        <li key={key} className="flex items-start gap-3 sm:flex-col sm:gap-2">
          <Icon aria-hidden="true" className="size-6 shrink-0 text-[var(--site-blue)]" />
          <span>
            <span className="block text-[0.9375rem] font-semibold text-[var(--site-navy)]">
              {t(`${key}.title`)}
            </span>
            <span className="site-small block">{t(`${key}.body`)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
