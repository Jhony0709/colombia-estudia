import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Carousel } from '@fluxus-ui/ui/react';
import { SiteContainer } from '../site-container';
import { Reveal } from '../motion/Reveal';

/**
 * «Así se ve estudiar en ALBA» (8/12): tres pantallas reales de la plataforma, cada una junto a
 * la promesa que prueba. Datos de ejemplo (una estudiante ficticia), nunca de estudiantes reales.
 * Recortes sin marco de teléfono. En el celular, un carrusel de Fluxus que deja ver la siguiente;
 * desde 56rem de ancho, las tres en fila.
 */
const SHOTS = [
  ['ruta', 1090],
  ['semana', 890],
  ['asesor', 660],
] as const;

export async function ProductShots() {
  const t = await getTranslations('landing.shots');
  return (
    <section
      aria-labelledby="plataforma-title"
      className="bg-[var(--site-canvas)] py-12 sm:py-16 lg:py-20"
    >
      <SiteContainer>
        <Reveal className="max-w-[40rem] space-y-3">
          <p className="site-eyebrow m-0">{t('eyebrow')}</p>
          <h2 id="plataforma-title" className="site-h2 m-0">
            {t('titleA')} <span className="site-accent">{t('titleB')}</span>
          </h2>
          <p className="site-small m-0">{t('note')}</p>
        </Reveal>
        <Carousel
          label={t('carousel.label')}
          labels={{
            previous: t('carousel.previous'),
            next: t('carousel.next'),
            // Plantilla que llena el carrusel: sin interpolar aquí.
            position: t.raw('carousel.position') as string,
          }}
          controls
          gridFrom={56}
          columns={3}
          className="site-shots mt-8 lg:mt-12"
        >
          {SHOTS.map(([key, height]) => (
            <div key={key} className="site-shot">
              <div className="space-y-1">
                <h3 className="site-h3 m-0">{t(`items.${key}.title`)}</h3>
                <p className="site-small m-0">{t(`items.${key}.body`)}</p>
              </div>
              <div className="site-shot-frame">
                <Image
                  src={`/landing/plataforma-${key}.webp`}
                  alt={t(`items.${key}.alt`)}
                  width={780}
                  height={height}
                  sizes="(min-width: 1024px) 360px, 80vw"
                  className="block h-auto w-full"
                />
              </div>
            </div>
          ))}
        </Carousel>
      </SiteContainer>
    </section>
  );
}
