/** @jest-environment jsdom */
/**
 * Tests for FormField atom.
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FormDate, FormField, FormInput, FormSelect, useFormField } from './FormField';

// Test component that uses useFormField hook
function TestInput({ name }: { name: string }) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { hasError, ...fieldProps } = useFormField();
  return <input data-testid="test-input" name={name} {...fieldProps} />;
}

describe('FormField', () => {
  it('renders label and associates with input via htmlFor', () => {
    render(
      <FormField label="Correo" name="email">
        <TestInput name="email" />
      </FormField>
    );

    const label = screen.getByText('Correo');
    const input = screen.getByTestId('test-input');

    expect(label).toHaveAttribute('for', input.id);
  });

  it('generates unique IDs using useId pattern', () => {
    render(
      <>
        <FormField label="Campo 1" name="field1">
          <TestInput name="field1" />
        </FormField>
        <FormField label="Campo 2" name="field2">
          <TestInput name="field2" />
        </FormField>
      </>
    );

    const inputs = screen.getAllByTestId('test-input');
    expect(inputs).toHaveLength(2);
    expect(inputs[0]!.id).not.toBe(inputs[1]!.id);
    // IDs should include the name
    expect(inputs[0]!.id).toContain('field1');
    expect(inputs[1]!.id).toContain('field2');
  });

  it('shows hint when no error', () => {
    render(
      <FormField label="Contraseña" name="password" hint="Mínimo 12 caracteres">
        <TestInput name="password" />
      </FormField>
    );

    expect(screen.getByText('Mínimo 12 caracteres')).toBeInTheDocument();
  });

  it('connects hint to input via aria-describedby', () => {
    render(
      <FormField label="Contraseña" name="password" hint="Mínimo 12 caracteres">
        <TestInput name="password" />
      </FormField>
    );

    const input = screen.getByTestId('test-input');
    const hint = screen.getByText('Mínimo 12 caracteres');

    expect(input).toHaveAttribute('aria-describedby', hint.id);
  });

  it('shows error message with role="alert"', () => {
    render(
      <FormField label="Correo" name="email" error="Correo inválido">
        <TestInput name="email" />
      </FormField>
    );

    const error = screen.getByRole('alert');
    expect(error).toHaveTextContent('Correo inválido');
  });

  it('connects error to input via aria-describedby', () => {
    render(
      <FormField label="Correo" name="email" error="Correo inválido">
        <TestInput name="email" />
      </FormField>
    );

    const input = screen.getByTestId('test-input');
    const error = screen.getByRole('alert');

    expect(input).toHaveAttribute('aria-describedby', error.id);
  });

  it('hides hint when error is shown', () => {
    render(
      <FormField label="Correo" name="email" hint="ejemplo@correo.com" error="Correo inválido">
        <TestInput name="email" />
      </FormField>
    );

    expect(screen.queryByText('ejemplo@correo.com')).not.toBeInTheDocument();
    expect(screen.getByText('Correo inválido')).toBeInTheDocument();
  });

  it('sets aria-invalid when error present', () => {
    render(
      <FormField label="Correo" name="email" error="Correo inválido">
        <TestInput name="email" />
      </FormField>
    );

    expect(screen.getByTestId('test-input')).toHaveAttribute('aria-invalid', 'true');
  });

  it('does not set aria-invalid when no error', () => {
    render(
      <FormField label="Correo" name="email">
        <TestInput name="email" />
      </FormField>
    );

    expect(screen.getByTestId('test-input')).not.toHaveAttribute('aria-invalid');
  });

  it('shows required asterisk on label', () => {
    render(
      <FormField label="Nombre" name="name" required>
        <TestInput name="name" />
      </FormField>
    );

    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('sets aria-required when required', () => {
    render(
      <FormField label="Nombre" name="name" required>
        <TestInput name="name" />
      </FormField>
    );

    expect(screen.getByTestId('test-input')).toHaveAttribute('aria-required', 'true');
  });

  it('accepts custom className', () => {
    const { container } = render(
      <FormField label="Campo" name="field" className="custom-class">
        <TestInput name="field" />
      </FormField>
    );

    expect(container.firstChild).toHaveClass('custom-class');
  });
});

describe('FormInput', () => {
  it('integrates with FormField context', () => {
    render(
      <FormField label="Correo" name="email" error="Campo requerido" required>
        <FormInput name="email" type="email" />
      </FormField>
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).toHaveClass('fx-input');
  });

  it('throws when used outside FormField', () => {
    // Suppress console.error for this test
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      render(<FormInput name="orphan" />);
    }).toThrow('useFormField must be used within FormField');

    consoleSpy.mockRestore();
  });
});

describe('useFormField', () => {
  it('throws when used outside FormField', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    function TestComponent() {
      useFormField();
      return null;
    }

    expect(() => {
      render(<TestComponent />);
    }).toThrow('useFormField must be used within FormField');

    consoleSpy.mockRestore();
  });
});

describe('FormSelect', () => {
  it('receives the id, description and required state from the field', () => {
    render(
      <FormField label="Rol" name="rol" required hint="Elige uno">
        <FormSelect name="rol">
          <option value="STUDENT">Estudiante</option>
        </FormSelect>
      </FormField>
    );

    const select = screen.getByLabelText(/Rol/);
    expect(select.tagName).toBe('SELECT');
    expect(select).toHaveAttribute('aria-required', 'true');
    expect(select).not.toHaveAttribute('required');
    expect(select).toHaveAccessibleDescription('Elige uno');
  });

  it('marks itself invalid when the field has an error', () => {
    render(
      <FormField label="Rol" name="rol" error="Elige un rol">
        <FormSelect name="rol">
          <option value="">—</option>
        </FormSelect>
      </FormField>
    );

    expect(screen.getByLabelText(/Rol/)).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('FormDate', () => {
  it('se escribe en dd/mm/aaaa, envía YYYY-MM-DD y lleva la etiqueta del campo', () => {
    const onChange = jest.fn();
    const { container } = render(
      <FormField label="Inicio" name="startsOn" required>
        <FormDate name="startsOn" value="" onChange={onChange} />
      </FormField>
    );

    const field = screen.getByLabelText(/Inicio/);
    fireEvent.change(field, { target: { value: '05/12/2026' } });
    fireEvent.blur(field);
    expect(onChange).toHaveBeenCalledWith('2026-12-05');
    expect(container.querySelector('input[type="hidden"][name="startsOn"]')).toBeInTheDocument();
    // Obligatorio: sin botón de borrar.
    expect(screen.queryByRole('button', { name: 'Borrar la fecha' })).not.toBeInTheDocument();
  });

  it('si no es obligatorio, se borra con su botón', () => {
    const onChange = jest.fn();
    render(
      <FormField label="Acceso hasta" name="accessUntil">
        <FormDate name="accessUntil" value="2026-12-05" onChange={onChange} />
      </FormField>
    );

    expect(screen.getByLabelText('Acceso hasta')).toHaveValue('05/12/2026');
    fireEvent.click(screen.getByRole('button', { name: 'Borrar la fecha' }));
    expect(onChange).toHaveBeenCalledWith('');
  });
  // Pedido 12 (Fluxus 0.25): la fecha de nacimiento del registro la puede llenar el navegador.
  it('pasa autoComplete al campo y abre el calendario en startAt', () => {
    render(
      <FormField label="Fecha de nacimiento" name="birthDate" required>
        <FormDate name="birthDate" value="" autoComplete="bday" startAt="2010-12" />
      </FormField>
    );
    expect(screen.getByLabelText(/Fecha de nacimiento/)).toHaveAttribute('autocomplete', 'bday');
    fireEvent.click(screen.getByRole('button', { name: 'Elegir en el calendario' }));
    expect(screen.getByRole('button', { name: /2010, elegir el mes/ })).toBeInTheDocument();
  });
});
