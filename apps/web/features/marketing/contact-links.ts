/**
 * Enlaces de contacto de la portada. Puro, para poder probarlo sin Next.
 */

/**
 * `wa.me` solo acepta dígitos con indicativo de país, sin `+` ni espacios. `message` (28/9)
 * va como `?text=` y aparece ya escrito en el chat: quien escribe no tiene que pensar cómo
 * empezar.
 */
export function whatsappUrl(phone: string | null, message?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  const text = message?.trim() ? `?text=${encodeURIComponent(message.trim())}` : '';
  return `https://wa.me/${digits}${text}`;
}

export interface ContactLink {
  href: string;
  /** WhatsApp abre en pestaña nueva; `mailto:` no. */
  external: boolean;
}

/** El mismo contacto con otro mensaje ya escrito (6/12): WhatsApp cambia `?text=`; el correo, el cuerpo. */
export function withMessage(contact: ContactLink, message: string): ContactLink {
  const base = contact.href.split('?')[0];
  const key = contact.external ? 'text' : 'body';
  return { ...contact, href: `${base}?${key}=${encodeURIComponent(message.trim())}` };
}

/** La acción principal de toda la portada: WhatsApp si hay teléfono, correo si no. */
export function primaryContact(phone: string | null, email: string, message?: string): ContactLink {
  const wa = whatsappUrl(phone, message);
  return wa ? { href: wa, external: true } : { href: `mailto:${email}`, external: false };
}
