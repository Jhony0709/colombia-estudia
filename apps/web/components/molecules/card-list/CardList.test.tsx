/** @jest-environment jsdom */
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { CardList } from './CardList';

describe('CardList', () => {
  it('una tarjeta por fila, en una lista con nombre, solo por debajo de sm', () => {
    render(
      <CardList
        label="Solicitudes abiertas"
        rows={[{ id: 'a' }, { id: 'b' }]}
        rowKey={(row) => row.id}
        card={(row) => <p>Fila {row.id}</p>}
      />
    );

    const list = screen.getByRole('list', { name: 'Solicitudes abiertas' });
    expect(list).toHaveClass('sm:hidden');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Fila b')).toBeInTheDocument();
  });
});
