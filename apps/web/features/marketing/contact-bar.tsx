'use client';

/**
 * La barra de WhatsApp del teléfono (6/12): fija abajo, de ancho completo, en vez del círculo sin
 * texto. Si la persona ya eligió su grado en la portada, el botón y el mensaje lo llevan.
 */

import { withMessage, type ContactLink } from './contact-links';
import { useGrade, useNudge } from './grade-store';
import { WhatsAppIcon } from './brand/whatsapp-icon';

export interface ContactBarCopy {
  label: string;
  /** Con `{next}`. */
  labelFrom: string;
  /** Con `{grade}`. */
  message: string;
  reply: string;
}

export function ContactBar({ contact, copy }: { contact: ContactLink; copy: ContactBarCopy }) {
  const grade = useGrade();
  const nudge = useNudge();
  const target =
    grade === null ? contact : withMessage(contact, copy.message.replace('{grade}', `${grade}`));
  return (
    <div className="site-bar">
      <a
        href={target.href}
        target={target.external ? '_blank' : undefined}
        rel={target.external ? 'noreferrer' : undefined}
        className="site-bar-btn"
        data-wa-pulse
        data-nudge={nudge}
        onClick={() => {
          (window as { dataLayer?: object[] }).dataLayer?.push({
            event: 'whatsapp_click',
            grade: grade === null ? undefined : `${grade}`,
            origin: 'barra',
          });
        }}
      >
        {contact.external && (
          <span className="site-wa-mark">
            <WhatsAppIcon className="size-6" />
            <span className="site-wa-dot" aria-hidden="true" />
          </span>
        )}
        {grade === null ? copy.label : copy.labelFrom.replace('{next}', String(grade + 1))}
      </a>
      <p className="site-bar-reply m-0">{copy.reply}</p>
    </div>
  );
}
