/**
 * La ayuda flotante del estudiante (14/12, pedido 14 de Fluxus): WhatsApp de la institución con
 * el mensaje ya escrito, o su correo. El contacto sale de `GET /api/me/profile` (`support`), el
 * mismo de «¿Algún dato está mal?» del perfil, con su nombre (`src/support.ts`).
 */

import { useEffect, useState } from 'react';
import { chat, help as helpIcon } from '@fluxus-ui/icons';
import { Icon } from '@fluxus-ui/native/icon';
import { FloatingAction, type ScrollHide } from '@fluxus-ui/native/screen';
import { loadSupport, type Support } from '../support';
import { copy } from '../copy';

const t = copy.help;

/** Como `whatsappUrl` de la web: solo dígitos con indicativo, y el mensaje como `?text=`. */
export function helpLink(
  s: Support,
  name: string | null
): { href: string; whatsapp: boolean } | null {
  const message = t.message(name);
  const digits = s.phone?.replace(/\D/g, '') ?? '';
  if (digits.length >= 10) {
    return { href: `https://wa.me/${digits}?text=${encodeURIComponent(message)}`, whatsapp: true };
  }
  if (s.email)
    return { href: `mailto:${s.email}?body=${encodeURIComponent(message)}`, whatsapp: false };
  return null;
}

export function HelpAction({ scroller }: { scroller: ScrollHide }) {
  const [link, setLink] = useState<{ href: string; whatsapp: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    loadSupport()
      .then((c) => alive && setLink(helpLink(c.support, c.name)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!link) return null;
  return (
    <FloatingAction
      label={t.label}
      aria-label={link.whatsapp ? t.whatsapp : t.email}
      icon={<Icon icon={link.whatsapp ? chat : helpIcon} />}
      href={link.href}
      scroller={scroller}
      testID="help-action"
    />
  );
}
