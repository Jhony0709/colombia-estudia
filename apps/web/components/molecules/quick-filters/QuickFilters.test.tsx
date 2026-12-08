/** @jest-environment jsdom */
/**
 * QuickFilters (7/12): cada filtro es un enlace con su cuenta y el activo se anuncia.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { QuickFilters } from './QuickFilters';

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

// jsdom no hace scroll: el `Segmented` de Fluxus lleva la marca hasta el activo con `scrollTo`.
beforeAll(() => {
  Element.prototype.scrollTo = () => undefined;
});

it('un enlace por filtro, con su cuenta; el activo lleva aria-current', () => {
  render(
    <QuickFilters
      label="Filtros rápidos"
      items={[
        { href: '/cartera', label: 'Todas', count: 40, current: false },
        { href: '/cartera?estado=OVERDUE', label: 'Con cuota vencida', count: 6, current: true },
      ]}
    />
  );
  const nav = screen.getByRole('navigation', { name: 'Filtros rápidos' });
  const links = nav.querySelectorAll('a');
  expect(links).toHaveLength(2);
  expect(links[1]).toHaveAttribute('href', '/cartera?estado=OVERDUE');
  expect(links[1]).toHaveAttribute('aria-current');
  expect(links[1]).toHaveTextContent('6');
  expect(links[0]).not.toHaveAttribute('aria-current');
});
