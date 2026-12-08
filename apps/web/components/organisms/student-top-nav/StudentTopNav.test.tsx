/** @jest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { StudentTopNav } from './StudentTopNav';
import { TooltipProvider } from '@/components/atoms/tooltip';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

jest.mock('next/navigation', () => ({
  usePathname: () => '/aprender',
  useRouter: () => ({ push: jest.fn() }),
}));

const renderBar = (advisor?: { href: string; external: boolean } | null) =>
  render(
    <TooltipProvider>
      <StudentTopNav
        institutionName="ALBA"
        items={[{ href: '/aprender', label: 'Mis programas' }]}
        personName="Ana Gómez"
        theme="light"
        advisor={advisor}
      />
    </TooltipProvider>
  );

describe('StudentTopNav', () => {
  it('el asesor, a un toque: WhatsApp en pestaña nueva y dicho en voz alta', () => {
    renderBar({ href: 'https://wa.me/573001112233?text=hola', external: true });

    const link = screen.getByRole('link', { name: /Escribir a un asesor por WhatsApp/ });
    expect(link).toHaveAttribute('href', 'https://wa.me/573001112233?text=hola');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('sin teléfono, por correo y en la misma pestaña; sin contacto, nada', () => {
    const { unmount } = renderBar({ href: 'mailto:ayuda@alba.co', external: false });
    expect(
      screen.getByRole('link', { name: 'Escribir a un asesor por correo' })
    ).not.toHaveAttribute('target');
    unmount();

    renderBar(null);
    expect(screen.queryByRole('link', { name: /asesor/ })).not.toBeInTheDocument();
  });
});
