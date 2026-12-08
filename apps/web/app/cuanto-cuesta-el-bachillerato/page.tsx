/**
 * `/cuanto-cuesta-el-bachillerato` (23/11): los precios salen de la plataforma, los mismos que
 * dice el bot (`features/messaging/server/facts.service.ts`).
 */

import { SitePage, sitePageMetadata } from '@/features/marketing/site-page';
import { priceValues } from '@/features/marketing/price-values';

export const generateMetadata = async () => sitePageMetadata('precio', await priceValues());

export default async function Page() {
  return <SitePage pageKey="precio" values={await priceValues()} />;
}
