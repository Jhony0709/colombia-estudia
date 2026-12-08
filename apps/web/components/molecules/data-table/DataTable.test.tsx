/** @jest-environment jsdom */
/**
 * Tests for DataTable.
 * SSOT: plan/11-ux.md:56, DESIGN.md §Espaciado
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { DataTable } from './DataTable';

interface Row {
  id: string;
  name: string;
}

const columns = [{ key: 'name', header: 'Nombre', cell: (row: Row) => row.name }];

describe('DataTable', () => {
  it('describes itself with a caption instead of leaving the table unnamed', () => {
    render(
      <DataTable<Row>
        caption="Personas de la institución"
        rows={[{ id: '1', name: 'Ana' }]}
        columns={columns}
        rowKey={(row) => row.id}
        empty={<p>vacío</p>}
      />
    );

    expect(screen.getByRole('table', { name: 'Personas de la institución' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Nombre' })).toBeInTheDocument();
  });

  it('makes the scroll container reachable by keyboard and gives it a name', () => {
    render(
      <DataTable<Row>
        caption="Personas de la institución"
        rows={[{ id: '1', name: 'Ana' }]}
        columns={columns}
        rowKey={(row) => row.id}
        empty={<p>vacío</p>}
      />
    );

    // A scrollable region only a mouse can reach is not reachable (WCAG 2.1.1).
    expect(screen.getByRole('region', { name: 'Personas de la institución' })).toHaveAttribute(
      'tabindex',
      '0'
    );
  });

  // 4/10: en el teléfono la tabla enseña lo que identifica la fila; el resto, desde `md`.
  it('oculta en pantallas estrechas la columna marcada con hideBelow, cabecera y celdas', () => {
    render(
      <DataTable<Row>
        caption="Personas"
        rows={[{ id: '1', name: 'Ana' }]}
        columns={[
          ...columns,
          { key: 'id', header: 'Código', hideBelow: 'md', cell: (row: Row) => row.id },
        ]}
        rowKey={(row) => row.id}
        empty={<p>vacío</p>}
      />
    );

    // Desde la fase 6 la mide la tabla (consulta de contenedor de Fluxus), no la ventana.
    expect(screen.getByRole('columnheader', { name: 'Código' })).toHaveAttribute(
      'data-fx-hide-below',
      '32'
    );
    expect(screen.getByRole('cell', { name: '1' })).toHaveAttribute('data-fx-hide-below', '32');
    expect(screen.getByRole('columnheader', { name: 'Nombre' })).not.toHaveAttribute(
      'data-fx-hide-below'
    );
  });

  it('abre la fila que dice quien la usa y le avisa de la que se pulsa', () => {
    const onToggle = jest.fn();
    render(
      <DataTable<Row>
        caption="Personas"
        rows={[
          { id: '1', name: 'Ana' },
          { id: '2', name: 'Luis' },
        ]}
        columns={columns}
        rowKey={(row) => row.id}
        empty={<p>vacío</p>}
        expandable={{
          isExpanded: (row) => row.id === '1',
          onToggle,
          content: (row) => <p>Detalle de {row.name}</p>,
          label: (row, expanded) => `${expanded ? 'Cerrar' : 'Abrir'} ${row.name}`,
        }}
      />
    );

    expect(screen.getByText('Detalle de Ana')).toBeInTheDocument();
    expect(screen.queryByText('Detalle de Luis')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir Luis' }));
    expect(onToggle).toHaveBeenCalledWith({ id: '2', name: 'Luis' });
    expect(screen.getByRole('button', { name: 'Cerrar Ana' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('renders the empty state instead of an empty grid', () => {
    render(
      <DataTable<Row>
        caption="Personas"
        rows={[]}
        columns={columns}
        rowKey={(row) => row.id}
        empty={<p>Aún no hay personas.</p>}
      />
    );

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Aún no hay personas.')).toBeInTheDocument();
  });
});
