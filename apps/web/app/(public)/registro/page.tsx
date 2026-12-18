/**
 * `/registro` — la persona se da de alta sola (Fase B, 23/9).
 * SSOT: docs/plan-redefinicion-2009.md Fase B.1, reference/01-routing/routes.md.
 *
 * Con sesión no tiene sentido: `/` ya manda a cada rol a su área. Sin sesión, el
 * formulario. El nombre de la institución y la política vienen del contexto (tenant fijo).
 */

import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRequestContext } from '@/lib/authz/request-context';
import { HOME_AFTER_LOGIN } from '@/lib/authz/routes';
import { APPROVED_GRADES } from '@/features/people/entry-route';
import RegistrationContent from './registration-content';

export const metadata: Metadata = {
  title: 'Regístrate',
  description: 'Crea tu cuenta en ALBA Futuro Educativo y empieza tu bachillerato en línea.',
  alternates: { canonical: '/registro' },
};

export default async function RegistrationPage({
  searchParams,
}: {
  searchParams: Promise<{ grado?: string | string[] }>;
}) {
  const ctx = await getRequestContext();
  if (ctx.person) redirect(HOME_AFTER_LOGIN);
  // El grado que tocó en la portada (17/12) llega ya elegido; se puede cambiar.
  const { grado } = await searchParams;
  const grade = Number(typeof grado === 'string' ? grado : NaN);

  return (
    <RegistrationContent
      institutionName={ctx.institution.name}
      dataPolicyUrl={ctx.institution.dataPolicyUrl}
      initialGrade={(APPROVED_GRADES as readonly number[]).includes(grade) ? grade : null}
    />
  );
}
