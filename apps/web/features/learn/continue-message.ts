import type { EntryRoute } from '@/features/people/entry-route';

/** El mensaje para el tutor (17/12): lo que necesita para matricular y cobrar, y el código que enlaza el chat. */
export function continueMessage({
  givenName,
  lastApprovedGrade,
  route,
  email,
  code,
  requestId,
}: {
  givenName: string;
  lastApprovedGrade: number;
  route: EntryRoute;
  email: string | null;
  code: string;
  requestId: string | null;
}): string {
  return [
    `Hola 👋 Soy ${givenName}. Terminé la Introducción y quiero seguir con mi bachillerato.`,
    `Aprobé ${lastApprovedGrade}.º: empiezo en ${route.startGrade}.º con ${route.components} componentes.`,
    `Mi correo: ${email ?? '—'} · ${code}${requestId ? ` · Solicitud ${requestId}` : ''}`,
  ].join('\n');
}
