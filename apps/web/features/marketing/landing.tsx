/**
 * Portada pública: ALBA Futuro Educativo (rebranding, 5/10; antes «Colombia Estudia», 19/9).
 * SSOT: reference/01-routing/routes.md (`/`), docs/brand/README.md; referencia visual:
 * docs/brand/alba-landing-reference.png y alba-brand-board.png.
 *
 * Tiene piel propia (`site.css`, Lexend) y no sigue los tokens del producto al pie de la letra:
 * es la presentación ante un posible alumno. Lo que sí comparte es lo no negociable: contraste
 * AA, foco visible, objetivos de 44 px, HTML semántico, movimiento reducido.
 *
 * Una sola narrativa, unida por las ondas del isotipo: hero → la realidad adulta → el programa
 * → historias → el proceso → valores → preguntas → el cierre. Siempre en claro.
 *
 * Movimiento (5/10): `motion/` (tokens y primitivos) y la entrada del hero en `site.css`. Cada
 * sección anima solo lo suyo y una vez; las secciones de color nunca se desvanecen enteras (bajo
 * una onda se vería un hueco). `MotionRoot` va al final: decide qué se oculta al hidratar.
 */

import { lexend } from '@/app/fonts/site';
import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { cn } from '@/lib/utils';
import { primaryContact } from './contact-links';
import { StickyHeaderShadow } from './reveal';
import { MotionRoot } from './motion/MotionRoot';
import { WaveSeparator } from './brand/wave-separator';
import { SiteHeader } from './sections/site-header';
import { Hero } from './sections/hero';
import { AdultLearning } from './sections/adult-learning';
import { Programs } from './sections/programs';
import { Stories } from './sections/stories';
import { ProcessTimeline } from './sections/process-timeline';
import { ProductShots } from './sections/product-shots';
import { Faq, type LandingPrices } from './sections/faq';
import { FinalCta } from './sections/final-cta';
import { RouteForm } from './route-form';
import { GradePicker } from './grade-picker';
import { HeroExplainer } from './hero-explainer';
import { SITE_VIDEOS } from './videos';
import { Gtm } from './gtm';
import { Ratings } from './sections/ratings';
import type { PublicRating } from '@/features/feedback/server/public-rating.service';
import { gradePickerCopy, routeFormCopy } from './route-form-copy';
import { SiteFooter } from './sections/site-footer';
import { FloatingContact } from './sections/floating-contact';
import { StructuredData } from './structured-data';
import './site.css';

export interface LandingInstitution {
  name: string;
  supportEmail: string;
  supportPhone: string | null;
  dataPolicyUrl: string | null;
}

export async function Landing({
  institution,
  signedIn,
  prices,
  rating = null,
}: {
  institution: LandingInstitution;
  signedIn: boolean;
  prices: LandingPrices;
  /** La encuesta de las etapas (6/12); `null` con menos de 10 respuestas. */
  rating?: PublicRating | null;
}) {
  const t = await getTranslations('landing');
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  // El mensaje pre-escrito del chat (28/9): el teléfono sigue saliendo de la institución.
  const contact = primaryContact(
    institution.supportPhone,
    institution.supportEmail,
    t('contact.message', { name: institution.name })
  );
  // «Cuéntanos tu historia» abre el chat con el grado en el que se quedó la persona.
  const storyContact = primaryContact(
    institution.supportPhone,
    institution.supportEmail,
    t('stories.whatsappMessage')
  );
  return (
    <div className={cn('site theme-light-scope min-h-screen', lexend.variable)}>
      <SiteHeader signedIn={signedIn} />
      <StickyHeaderShadow />
      <main id="contenido">
        <Hero
          modulePrice={prices.modulePrice}
          rating={rating}
          picker={
            <GradePicker contact={contact} copy={await gradePickerCopy()} register={!signedIn} />
          }
          explainer={
            SITE_VIDEOS.explain ? (
              <HeroExplainer
                id={SITE_VIDEOS.explain}
                label={t('hero.explain.label')}
                title={t('hero.explain.title')}
                close={t('hero.explain.close')}
              />
            ) : null
          }
        />
        <AdultLearning />
        <WaveSeparator from="white" to="tint" variant="fall" accent="blue" origin="left" />
        <Programs contact={contact} />
        <WaveSeparator from="tint" to="navy" variant="rise" accent="sun" origin="right" tall />
        <Stories contact={storyContact} />
        <WaveSeparator from="navy" to="white" variant="fall" accent="blue" origin="left" />
        <ProcessTimeline />
        <ProductShots />
        {rating && <Ratings rating={rating} />}
        <Faq contact={contact} prices={prices} />
        <FinalCta
          contact={contact}
          signedIn={signedIn}
          form={
            <RouteForm
              phone={institution.supportPhone}
              email={institution.supportEmail}
              copy={await routeFormCopy()}
              tone="dark"
            />
          }
        />
      </main>
      <SiteFooter institution={institution} signedIn={signedIn} />
      <FloatingContact contact={contact} />
      <MotionRoot />
      <StructuredData institution={institution} prices={prices} rating={rating} />
      <Gtm nonce={nonce} />
    </div>
  );
}
