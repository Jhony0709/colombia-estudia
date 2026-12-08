'use client';

/**
 * «Conocer mi ruta» (6/12, propuesta SEA/SEO, lámina 20): nombre, último grado y ciudad, y abre
 * WhatsApp con el mensaje escrito. No se guarda nada: los datos van del navegador al chat. Sin
 * WhatsApp de la institución, abre el correo. El número no se pregunta: escribe desde el suyo.
 */

import { useId, useState, type FormEvent } from 'react';
import { cn } from '@/lib/utils';
import { whatsappUrl } from './contact-links';

export interface RouteFormCopy {
  name: string;
  grade: string;
  gradePlaceholder: string;
  grades: string[];
  city: string;
  submit: string;
  /** Con `{name}`, `{grade}` y `{city}`. */
  message: string;
  mailSubject: string;
}

export function RouteForm({
  id,
  phone,
  email,
  copy,
  tone = 'light',
}: {
  id?: string;
  phone: string | null;
  email: string;
  copy: RouteFormCopy;
  tone?: 'light' | 'dark';
}) {
  const ids = useId();
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [city, setCity] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = copy.message
      .replace('{name}', name.trim())
      .replace('{grade}', grade)
      .replace('{city}', city.trim());
    // Para la medición (GTM): el grado, nunca el nombre ni la ciudad.
    (window as { dataLayer?: object[] }).dataLayer?.push({ event: 'conocer_mi_ruta', grade });
    const wa = whatsappUrl(phone, text);
    if (wa) window.open(wa, '_blank', 'noopener');
    else
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(copy.mailSubject)}&body=${encodeURIComponent(text)}`;
  };

  const label = cn(
    'site-small block font-medium',
    tone === 'dark' ? '!text-white' : '!text-[var(--site-navy)]'
  );
  return (
    <form
      id={id}
      onSubmit={submit}
      className="site-route-form grid gap-3 sm:grid-cols-3 sm:items-end"
    >
      <div className="space-y-1">
        <label htmlFor={`${ids}-name`} className={label}>
          {copy.name}
        </label>
        <input
          id={`${ids}-name`}
          className="site-field"
          autoComplete="given-name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor={`${ids}-grade`} className={label}>
          {copy.grade}
        </label>
        <select
          id={`${ids}-grade`}
          className="site-field"
          required
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
        >
          <option value="" disabled>
            {copy.gradePlaceholder}
          </option>
          {copy.grades.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor={`${ids}-city`} className={label}>
          {copy.city}
        </label>
        <input
          id={`${ids}-city`}
          className="site-field"
          autoComplete="address-level2"
          required
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
      </div>
      <button
        type="submit"
        className={cn(
          'site-btn sm:col-span-3 sm:justify-self-start',
          tone === 'dark' ? 'site-btn--yellow' : 'site-btn--primary'
        )}
      >
        {copy.submit}
      </button>
    </form>
  );
}
