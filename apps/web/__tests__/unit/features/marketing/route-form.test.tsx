/** @jest-environment jsdom */
/**
 * «Conocer mi ruta» (6/12): con los tres datos abre WhatsApp con el mensaje escrito; no guarda nada.
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { RouteForm, type RouteFormCopy } from '@/features/marketing/route-form';

const copy: RouteFormCopy = {
  name: 'Tu nombre',
  grade: 'Último grado que aprobaste',
  gradePlaceholder: 'Elige uno',
  grades: ['8.º', '9.º'],
  city: 'Ciudad',
  submit: 'Conocer mi ruta',
  message: 'Hola, soy {name}, de {city}. Mi último grado es {grade}.',
  mailSubject: 'Quiero conocer mi ruta',
};

function fill() {
  fireEvent.change(screen.getByLabelText('Tu nombre'), { target: { value: ' Ana ' } });
  fireEvent.change(screen.getByLabelText('Último grado que aprobaste'), {
    target: { value: '9.º' },
  });
  fireEvent.change(screen.getByLabelText('Ciudad'), { target: { value: 'Cali' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Conocer mi ruta' }).closest('form')!);
}

it('abre WhatsApp con el nombre, la ciudad y el grado', () => {
  const open = jest.spyOn(window, 'open').mockImplementation(() => null);
  render(<RouteForm phone="+57 301 000 0000" email="a@b.co" copy={copy} />);
  fill();
  expect(open).toHaveBeenCalledWith(
    `https://wa.me/573010000000?text=${encodeURIComponent('Hola, soy Ana, de Cali. Mi último grado es 9.º.')}`,
    '_blank',
    'noopener'
  );
});

it('los tres campos son obligatorios y tienen nombre', () => {
  render(<RouteForm phone={null} email="a@b.co" copy={copy} />);
  for (const label of ['Tu nombre', 'Último grado que aprobaste', 'Ciudad']) {
    expect(screen.getByLabelText(label)).toBeRequired();
  }
});

it('avisa a la medición con el grado, sin el nombre ni la ciudad', () => {
  jest.spyOn(window, 'open').mockImplementation(() => null);
  const dataLayer: object[] = [];
  (window as unknown as { dataLayer: object[] }).dataLayer = dataLayer;
  render(<RouteForm phone="+57 301 000 0000" email="a@b.co" copy={copy} />);
  fill();
  expect(dataLayer).toEqual([{ event: 'conocer_mi_ruta', grade: '9.º' }]);
});
