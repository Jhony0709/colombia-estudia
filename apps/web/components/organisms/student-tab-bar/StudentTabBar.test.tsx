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
  // 15/12: el tutor ya no es una pestaña; la ayuda es el botón flotante del layout.
  it('solo los destinos, sin pestaña del tutor', () => {
    render(<StudentTabBar items={items} />);
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['Inicio', 'Mi ruta']);
    expect(screen.queryByRole('link', { name: /Tutor/ })).not.toBeInTheDocument();
  });
});
