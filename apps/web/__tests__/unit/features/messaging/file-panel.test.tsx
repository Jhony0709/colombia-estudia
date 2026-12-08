/** @jest-environment jsdom */
/**
 * La ficha de un chat según el ancho (6/12): al lado desde `xl`; por debajo, en una hoja que se
 * abre con el botón. SSOT: app/(staff)/mensajes/file-panel.tsx.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilePanel, FilePanelButton, FilePanelProvider } from '@/app/(staff)/mensajes/file-panel';

jest.mock('@/components/organisms/sheet', () => ({
  Sheet: ({
    open,
    onOpenChange,
    title,
    children,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    children: React.ReactNode;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
        <button onClick={() => onOpenChange(false)}>Cerrar</button>
      </div>
    ) : null,
}));

function at(wide: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: wide,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;
}
const setup = () =>
  render(
    <FilePanelProvider>
      <FilePanel label="Ficha de Laura">
        <p>Matrícula BACH-2026-3</p>
      </FilePanel>
      <FilePanelButton label="Ver ficha" hint="Laura Gómez" />
    </FilePanelProvider>
  );

it('en ancho va al lado, como complemento de la página', () => {
  at(true);
  setup();
  expect(screen.getByRole('complementary', { name: 'Ficha de Laura' })).toHaveTextContent(
    'Matrícula BACH-2026-3'
  );
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('en estrecho no se pinta hasta abrirla con el botón, y se cierra', async () => {
  at(false);
  setup();
  expect(screen.queryByText('Matrícula BACH-2026-3')).toBeNull();
  expect(screen.getByText('Laura Gómez')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Ver ficha' }));
  expect(screen.getByRole('dialog', { name: 'Ficha de Laura' })).toHaveTextContent(
    'Matrícula BACH-2026-3'
  );
  expect(screen.queryByRole('complementary')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('sin proveedor (fuera de un chat) queda al lado y sin botón', () => {
  at(false);
  render(
    <>
      <FilePanel label="Ficha">
        <p>Dentro</p>
      </FilePanel>
      <FilePanelButton label="Ver ficha" />
    </>
  );
  expect(screen.getByRole('complementary', { name: 'Ficha' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ver ficha' })).toBeNull();
});
