/** @jest-environment jsdom */
/**
 * «¿Hasta qué grado llegaste?» (6/12, portada A+B): un toque dice desde dónde sigue la persona y
 * el botón y la barra de WhatsApp llevan el grado en el mensaje. No se guarda nada.
 */

import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { GradePicker, type GradePickerCopy } from '@/features/marketing/grade-picker';
import { ContactBar } from '@/features/marketing/contact-bar';
import { setGrade } from '@/features/marketing/grade-store';
import { withMessage } from '@/features/marketing/contact-links';

const copy: GradePickerCopy = {
  question: '¿Hasta qué grado llegaste?',
  hint: 'Toca el último grado que aprobaste.',
  summaryOne: 'Sigues desde {next}.º: te falta 1 grado.',
  summaryMany: 'Sigues desde {next}.º: te faltan {count} grados.',
  cta: 'Conocer mi ruta',
  ctaFrom: 'Conocer mi ruta desde {next}.º',
  message: 'Hola, aprobé {grade}.º y quiero conocer mi ruta.',
  pathLabel: 'Tu camino hasta el diploma',
  done: 'ya lo aprobaste',
  todo: 'te falta',
  diploma: 'Diploma',
  reply: 'Se abre WhatsApp con tu mensaje listo.',
  register: 'Crea tu usuario gratis',
  registerReply: 'Empiezas ya la Introducción.',
};
const contact = { href: 'https://wa.me/573001234567?text=Hola', external: true };
const bar = {
  label: 'Escribir por WhatsApp',
  labelFrom: 'Conocer mi ruta desde {next}.º',
  message: copy.message,
  reply: 'Un asesor te responde en minutos.',
};

afterEach(() => act(() => setGrade(null)));

it('sin elegir, el botón es el contacto de siempre y el camino está apagado', () => {
  render(<GradePicker contact={contact} copy={copy} />);
  expect(screen.getByText('Toca el último grado que aprobaste.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Conocer mi ruta' })).toHaveAttribute(
    'href',
    contact.href
  );
  expect(document.querySelectorAll('.site-path [data-state="idle"]')).toHaveLength(7);
});

it('al tocar un grado dice desde dónde sigue y el mensaje lo lleva', () => {
  const dataLayer: object[] = [];
  (window as { dataLayer?: object[] }).dataLayer = dataLayer;
  render(<GradePicker contact={contact} copy={copy} />);
  fireEvent.click(screen.getByRole('button', { name: '8.º' }));

  expect(screen.getByRole('button', { name: '8.º' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Sigues desde 9.º: te faltan 3 grados.')).toBeInTheDocument();
  expect(document.querySelectorAll('.site-path [data-state="done"]')).toHaveLength(3);
  expect(document.querySelectorAll('.site-path [data-state="todo"]')).toHaveLength(3);
  // 7/12: cada estación dice en texto su grado y si falta; el número visible es decorativo.
  const path = screen.getByRole('list', { name: 'Tu camino hasta el diploma' });
  expect(path).toHaveTextContent('8.º: ya lo aprobaste');
  expect(path).toHaveTextContent('9.º: te falta');
  expect(path).toHaveTextContent('Diploma');
  const cta = screen.getByRole('link', { name: 'Conocer mi ruta desde 9.º' });
  expect(decodeURIComponent(cta.getAttribute('href')!)).toBe(
    'https://wa.me/573001234567?text=Hola, aprobé 8.º y quiero conocer mi ruta.'
  );
  // jsdom no navega: solo se mide el clic.
  cta.addEventListener('click', (event) => event.preventDefault());
  fireEvent.click(cta);
  expect(dataLayer).toEqual([{ event: 'conocer_mi_ruta', grade: '8', origin: 'hero' }]);

  fireEvent.click(screen.getByRole('button', { name: '10.º' }));
  expect(screen.getByText('Sigues desde 11.º: te falta 1 grado.')).toBeInTheDocument();
});

it('la barra del teléfono sigue al grado elegido en la portada', () => {
  render(
    <>
      <GradePicker contact={contact} copy={copy} />
      <ContactBar contact={contact} copy={bar} />
    </>
  );
  expect(screen.getByRole('link', { name: 'Escribir por WhatsApp' })).toHaveAttribute(
    'href',
    contact.href
  );
  fireEvent.click(screen.getByRole('button', { name: '6.º' }));
  const links = screen.getAllByRole('link', { name: 'Conocer mi ruta desde 7.º' });
  expect(links).toHaveLength(2);
  expect(links[1]!.getAttribute('href')).toContain('aprob%C3%A9%206');
});

it('cada grado elegido reinicia la microinteracción de los dos botones', () => {
  const { unmount } = render(
    <>
      <GradePicker contact={contact} copy={copy} />
      <ContactBar contact={contact} copy={bar} />
    </>
  );
  const nudges = () =>
    [...document.querySelectorAll('.site-picker-cta, .site-bar-btn')].map((el) =>
      el.getAttribute('data-nudge')
    );
  // Registro, WhatsApp de la portada (secundario desde el 17/12: no se anima) y la barra.
  expect(nudges()).toEqual([null, null, null]);
  fireEvent.click(screen.getByRole('button', { name: '7.º' }));
  expect(nudges()).toEqual(['a', null, 'a']);
  fireEvent.click(screen.getByRole('button', { name: '9.º' }));
  expect(nudges()).toEqual(['b', null, 'b']);
  unmount();
  // Al montar otra página con el grado ya elegido, no se anima sola.
  render(<ContactBar contact={contact} copy={bar} />);
  expect(nudges()).toEqual([null]);
});

it('withMessage cambia el texto de WhatsApp y el cuerpo del correo', () => {
  expect(withMessage(contact, ' Hola ').href).toBe('https://wa.me/573001234567?text=Hola');
  expect(withMessage({ href: 'mailto:a@b.co', external: false }, 'Hola').href).toBe(
    'mailto:a@b.co?body=Hola'
  );
});

it('sin sesión, «Crea tu usuario» va primero y lleva el grado al registro (17/12)', () => {
  const dataLayer: object[] = [];
  (window as { dataLayer?: object[] }).dataLayer = dataLayer;
  render(<GradePicker contact={contact} copy={copy} />);
  expect(screen.getByRole('link', { name: 'Crea tu usuario gratis' })).toHaveAttribute(
    'href',
    '/registro'
  );
  fireEvent.click(screen.getByRole('button', { name: '9.º' }));
  const register = screen.getByRole('link', { name: 'Crea tu usuario gratis' });
  expect(register).toHaveAttribute('href', '/registro?grado=9');
  expect(register).toHaveClass('site-btn--primary');
  expect(screen.getByRole('link', { name: 'Conocer mi ruta desde 10.º' })).toHaveClass(
    'site-btn--secondary'
  );
  register.addEventListener('click', (event) => event.preventDefault());
  fireEvent.click(register);
  expect(dataLayer).toEqual([{ event: 'crear_usuario', grade: '9', origin: 'hero' }]);
});

it('con sesión no hay registro y WhatsApp vuelve a ser el principal', () => {
  render(<GradePicker contact={contact} copy={copy} register={false} />);
  expect(screen.queryByRole('link', { name: 'Crea tu usuario gratis' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Conocer mi ruta' })).toHaveClass('site-btn--primary');
});
