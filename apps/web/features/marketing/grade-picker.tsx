'use client';

/**
 * «¿Hasta qué grado llegaste?» (6/12, portada A+B): un toque en el último grado aprobado y el
 * botón abre WhatsApp con el grado ya escrito. No se guarda nada. Desde el 17/12 (Kris), sin
 * sesión, «Crea tu usuario gratis» va primero y lleva el grado a `/registro?grado=`. El camino
 * hasta el diploma se pinta con `data-state` (la CSP no admite estilos en línea).
 */

import { Check, GraduationCap } from '@/components/atoms/icon';
import { withMessage, type ContactLink } from './contact-links';
import { GRADES, setGrade, useGrade, useNudge } from './grade-store';

export interface GradePickerCopy {
  question: string;
  hint: string;
  /** Con `{next}`. */
  summaryOne: string;
  /** Con `{next}` y `{count}`. */
  summaryMany: string;
  cta: string;
  /** Con `{next}`. */
  ctaFrom: string;
  /** Con `{grade}`. */
  message: string;
  pathLabel: string;
  done: string;
  todo: string;
  diploma: string;
  reply: string;
  /** 17/12 (Kris): «Crea tu usuario gratis», la acción principal. */
  register: string;
  registerReply: string;
}

const LAST_GRADE = 11;
const PATH = [6, 7, 8, 9, 10, 11] as const;

export function GradePicker({
  contact,
  copy,
  register = true,
}: {
  contact: ContactLink;
  copy: GradePickerCopy;
  /** Sin sesión: crear usuario va primero y WhatsApp queda de segundo. */
  register?: boolean;
}) {
  const grade = useGrade();
  const nudge = useNudge();
  const next = grade === null ? null : grade + 1;
  const left = grade === null ? 0 : LAST_GRADE - grade;
  const summary =
    next === null
      ? copy.hint
      : (left === 1 ? copy.summaryOne : copy.summaryMany)
          .replace('{next}', String(next))
          .replace('{count}', String(left));
  const target =
    grade === null ? contact : withMessage(contact, copy.message.replace('{grade}', `${grade}`));

  return (
    <div className="site-picker">
      <p id="mi-grado" className="site-h3 m-0">
        {copy.question}
      </p>
      {/* Encima de los grados: en el teléfono la barra fija tapa lo que quede debajo. */}
      <p className="site-picker-summary m-0" aria-live="polite">
        {summary}
      </p>
      <div role="group" aria-labelledby="mi-grado" className="site-grades">
        {GRADES.map((value) => (
          <button
            key={value}
            type="button"
            className="site-grade"
            aria-pressed={value === grade}
            onClick={() => setGrade(value)}
          >
            {value}.º
          </button>
        ))}
      </div>
      <ol className="site-path" aria-label={copy.pathLabel}>
        {PATH.map((value) => {
          const done = grade !== null && value <= grade;
          return (
            <li key={value} data-state={grade === null ? 'idle' : done ? 'done' : 'todo'}>
              {/* Una estación por grado: el número, o una marca si ya lo aprobó. */}
              <span className="site-path-node" aria-hidden="true">
                {done ? <Check className="size-4" /> : value}
              </span>
              <span className="sr-only">
                {value}.º{grade !== null && `: ${done ? copy.done : copy.todo}`}
              </span>
            </li>
          );
        })}
        <li data-state={grade === null ? 'idle' : 'goal'}>
          <span className="site-path-node" aria-hidden="true">
            <GraduationCap className="size-4" />
          </span>
          <span className="site-path-goal">{copy.diploma}</span>
        </li>
      </ol>
      {register && (
        <a
          href={grade === null ? '/registro' : `/registro?grado=${grade}`}
          className="site-btn site-btn--primary site-picker-cta"
          data-nudge={nudge}
          onClick={() => {
            (window as { dataLayer?: object[] }).dataLayer?.push({
              event: 'crear_usuario',
              grade: grade === null ? undefined : `${grade}`,
              origin: 'hero',
            });
          }}
        >
          {copy.register}
        </a>
      )}
      <a
        href={target.href}
        target={target.external ? '_blank' : undefined}
        rel={target.external ? 'noreferrer' : undefined}
        className={
          register
            ? 'site-btn site-btn--secondary site-picker-cta'
            : 'site-btn site-btn--primary site-picker-cta'
        }
        data-nudge={register ? undefined : nudge}
        onClick={() => {
          // Para la medición (GTM): el grado y de dónde se pulsó, nada personal.
          (window as { dataLayer?: object[] }).dataLayer?.push({
            event: 'conocer_mi_ruta',
            grade: grade === null ? undefined : `${grade}`,
            origin: 'hero',
          });
        }}
      >
        {next === null ? copy.cta : copy.ctaFrom.replace('{next}', String(next))}
      </a>
      <p className="site-picker-reply m-0">{register ? copy.registerReply : copy.reply}</p>
    </div>
  );
}
