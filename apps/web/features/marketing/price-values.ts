import 'server-only';

import { getRequestContext } from '@/lib/authz/request-context';
import { botContext } from '@/features/messaging/server/facts.service';
import { cop } from '@/features/messaging/facts';
import type { PageValues } from './site-page';

/**
 * Los precios de la plataforma para las páginas del sitio (23/11), los mismos que el bot. Desde el
 * 6/12 (Jhonny) se publica el precio de cada etapa, no un total: depende del último grado aprobado.
 */
export async function priceValues(): Promise<PageValues> {
  const ctx = await getRequestContext();
  const { facts: f } = await botContext(ctx.institution.id);
  return {
    modulePrice: cop(f.modulePrice),
    graduationFee: cop(f.graduationFee),
    months: f.months,
    graduation: f.graduation,
    certificatePrice: cop(f.certificatePrice),
    certificateBusinessDays: f.certificateBusinessDays,
  };
}
