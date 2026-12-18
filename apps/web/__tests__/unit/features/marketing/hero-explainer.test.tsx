/** @jest-environment jsdom */
/** «Explícame» sobre la foto del hero (17/12, Kris). SSOT: features/marketing/hero-explainer.tsx. */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { HeroExplainer } from '@/features/marketing/hero-explainer';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = jest.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = jest.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  });
});

it('YouTube no carga hasta pulsar; al cerrar, el video se va', () => {
  render(<HeroExplainer id="abcdefghijk" label="Explícame" title="Así funciona" close="Cerrar" />);
  expect(document.querySelector('iframe')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Explícame' }));
  expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
  expect(document.querySelector('iframe')?.getAttribute('src')).toContain(
    'youtube-nocookie.com/embed/abcdefghijk'
  );

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar', hidden: true }));
  expect(document.querySelector('iframe')).toBeNull();
});
