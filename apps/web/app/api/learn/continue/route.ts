/**
 * POST /api/learn/continue — «Seguir con mi bachillerato» (17/12): `{ lastApprovedGrade }`.
 * PUT: solo guarda el grado, para que «Tu bachillerato» muestre su ruta.
 * GET (18/12, la app): `{ offer }`, lo que muestra «Tu bachillerato»; nulo si no aplica.
 * Guarda el grado, deja la solicitud de matrícula y devuelve el WhatsApp con el mensaje para el
 * tutor (código de la solicitud incluido). SSOT: features/learn/server/continue.service.ts.
 */

import { z } from 'zod';
import { apiHandler } from '@/lib/http/api-handler';
import { getRequestContext } from '@/lib/authz/request-context';
import { APIError } from '@/lib/core/errors';
import { businessPhone } from '@/lib/whatsapp/cloud-api';
import { whatsappUrl } from '@/features/marketing/contact-links';
import { APPROVED_GRADES } from '@/features/people/entry-route';
import {
  bachilleratoOfferOf,
  requestToContinue,
  setLastApprovedGrade,
} from '@/features/learn/server/continue.service';
import { continueMessage } from '@/features/learn/continue-message';

const schema = z.object({
  lastApprovedGrade: z
    .number()
    .int()
    .refine((g) => (APPROVED_GRADES as readonly number[]).includes(g), 'Elige un grado'),
});
type Input = z.infer<typeof schema>;

export const POST = apiHandler<Input>({ schema, capability: 'score.read.own' })(async (
  _req,
  _ctx,
  input
) => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  const result = await requestToContinue({
    institutionId: ctx.institution.id,
    personId: ctx.person.id,
    lastApprovedGrade: input.lastApprovedGrade,
  });
  const message = continueMessage({
    givenName: result.givenName,
    lastApprovedGrade: input.lastApprovedGrade,
    route: result.route,
    email: result.email,
    code: result.code,
    requestId: result.requestId,
  });
  return {
    route: result.route,
    whatsapp: whatsappUrl(businessPhone() ?? ctx.institution.supportPhone ?? null, message),
  };
});

export const GET = apiHandler({ capability: 'score.read.own' })(async () => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  return {
    offer: await bachilleratoOfferOf({
      institutionId: ctx.institution.id,
      personId: ctx.person.id,
    }),
  };
});

export const PUT = apiHandler<Input>({ schema, capability: 'score.read.own' })(async (
  _req,
  _ctx,
  input
) => {
  const ctx = await getRequestContext();
  if (!ctx.person) throw new APIError('Authentication required', 'UNAUTHENTICATED');
  await setLastApprovedGrade({
    institutionId: ctx.institution.id,
    personId: ctx.person.id,
    lastApprovedGrade: input.lastApprovedGrade,
  });
  return { saved: true };
});
