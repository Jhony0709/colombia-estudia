/** @jest-environment node */
/**
 * El horario de los asesores: desde el 6/12 (Jhonny), todos los días a toda hora. Antes, lunes a
 * sábado de 8:00 a 18:00 en Bogotá. SSOT: features/messaging/facts.ts.
 */

import { advisorsOpen } from '@/features/messaging/facts';

it.each([
  '2026-11-23T13:00:00.000Z', // lunes 8:00 en Bogotá
  '2026-11-23T12:59:00.000Z', // lunes 7:59
  '2026-11-23T23:00:00.000Z', // lunes 18:00
  '2026-11-22T15:00:00.000Z', // domingo 10:00
  '2026-11-24T08:00:00.000Z', // martes 3:00 a. m. en Bogotá
])('%s → hay asesores', (iso) => {
  expect(advisorsOpen(new Date(iso))).toBe(true);
});
