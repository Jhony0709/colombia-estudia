import { headers } from 'next/headers';
import { siteUrl } from '@/lib/seo/site-url';
import { getTranslations } from 'next-intl/server';
import { faqPage, serializeJsonLd } from '@/lib/seo/json-ld';
import type { LandingInstitution } from './landing';
import { SOCIAL_PROFILES } from './social-profiles';
import { FAQ_ITEMS, type LandingPrices } from './sections/faq';
import type { PublicRating } from '@/features/feedback/server/public-rating.service';

/**
 * JSON-LD de la portada (SEO-08), solo con datos visibles en la página. Con calificación (6/12),
 * el programa como `Course` con su `AggregateRating`: Google no admite reseñas propias sobre la
 * `Organization`, sí sobre un curso, y la cifra es la que se ve en «Opiniones», con las opiniones
 * publicadas que se leen allí.
 */
export async function StructuredData({
  institution,
  prices,
  rating = null,
}: {
  institution: LandingInstitution;
  prices: LandingPrices;
  rating?: PublicRating | null;
}) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const base = siteUrl();
  const t = await getTranslations('landing');
  // Las mismas preguntas que se ven en la sección de la portada.
  const faq = FAQ_ITEMS.map((key) => ({
    q: t(`faq.items.${key}.q`),
    a: t(`faq.items.${key}.a`, { ...prices }),
  }));
  const graph = [
    {
      '@type': 'EducationalOrganization',
      '@id': `${base}/#organizacion`,
      name: institution.name,
      url: `${base}/`,
      logo: `${base}/brand/alba-logo-horizontal.png`,
      email: institution.supportEmail,
      ...(institution.supportPhone ? { telephone: institution.supportPhone } : {}),
      sameAs: SOCIAL_PROFILES,
    },
    {
      '@type': 'WebSite',
      '@id': `${base}/#sitio`,
      name: institution.name,
      url: `${base}/`,
      inLanguage: 'es-CO',
      publisher: { '@id': `${base}/#organizacion` },
    },
    faqPage(faq),
    ...(rating
      ? [
          {
            '@type': 'Course',
            '@id': `${base}/#programa`,
            name: t('ratings.courseName'),
            description: t('ratings.courseDescription'),
            inLanguage: 'es-CO',
            provider: { '@id': `${base}/#organizacion` },
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: rating.average,
              ratingCount: rating.responses,
              bestRating: 5,
              worstRating: 1,
            },
            ...(rating.reviews.length > 0
              ? {
                  review: rating.reviews.map((review) => ({
                    '@type': 'Review',
                    author: { '@type': 'Person', name: review.author },
                    datePublished: review.date.slice(0, 10),
                    reviewBody: review.text,
                    reviewRating: {
                      '@type': 'Rating',
                      ratingValue: review.rating,
                      bestRating: 5,
                      worstRating: 1,
                    },
                  })),
                }
              : {}),
          },
        ]
      : []),
  ];
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(graph) }}
    />
  );
}
