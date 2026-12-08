/** `/preguntas-frecuentes`: página de contenido del sitio público (plan/13-seo.md, fase 1). */

import { SitePage, sitePageMetadata } from '@/features/marketing/site-page';
import { priceValues } from '@/features/marketing/price-values';

export const generateMetadata = () => sitePageMetadata('faq');

// La respuesta de «¿Cuánto cuesta?» lleva el precio de cada etapa (6/12).
export default async function Page() {
  return <SitePage pageKey="faq" values={await priceValues()} />;
}
