/**
 * Seguimiento a quien lleva días sin estudiar (14/12, Cristian): un correo corto que invita a
 * volver y ofrece ayuda. Lo envía el equipo desde `/seguimiento`, uno por día.
 */

import { escapeHtml, renderBrandedEmail } from './layout';

export function renderInactivityEmail(data: {
  givenName: string;
  institutionName: string;
  programName: string;
  origin: string | null;
}): { subject: string; html: string; text: string } {
  const subject = `${data.givenName}, te estamos esperando en ${data.programName}`;
  const line = `Hace unos días no te vemos por ${data.programName}. Tu avance sigue guardado: entra y sigue desde donde ibas.`;
  const help =
    '¿Algo te frenó? Responde este correo o escríbele a tu tutor y lo resolvemos juntos.';
  const text = `Hola ${data.givenName}. ${line} ${help}`;
  const name = escapeHtml(data.givenName);

  if (!data.origin) {
    return {
      subject,
      text,
      html: `<p>Hola ${name}.</p><p>${escapeHtml(line)}</p><p>${escapeHtml(help)}</p>`,
    };
  }
  return {
    subject,
    text,
    html: renderBrandedEmail({
      origin: data.origin,
      preheader: line,
      heading: `Hola, ${name}`,
      paragraphs: [escapeHtml(line), escapeHtml(help)],
      cta: { href: new URL('/aprender', data.origin).toString(), label: 'Seguir estudiando' },
      footnote: `Te escribe el equipo de ${escapeHtml(data.institutionName)}.`,
    }),
  };
}
