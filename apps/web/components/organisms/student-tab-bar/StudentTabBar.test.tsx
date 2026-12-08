/** @jest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { StudentTabBar } from './StudentTabBar';

jest.mock('next/navigation', () => ({ usePathname: () => '/aprender' }));

const items = [
  { href: '/aprender', label: 'Inicio' },
  { href: '/aprender/ruta', label: 'Mi ruta' },
];

describe('StudentTabBar', () => {
  it('en el teléfono, el asesor es una pestaña más que abre WhatsApp aparte', () => {
    render(
      <StudentTabBar
        items={items}
        advisor={{ href: 'https://wa.me/573001112233?text=hola', external: true }}
      />
    );

    const link = screen.getByRole('link', { name: /^Asesor por WhatsApp/ });
    expect(link).toHaveAttribute('href', 'https://wa.me/573001112233?text=hola');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument();
  });

  it('sin contacto, solo los destinos', () => {
    render(<StudentTabBar items={items} />);
    expect(screen.queryByRole('link', { name: /Asesor/ })).not.toBeInTheDocument();
  });
});
