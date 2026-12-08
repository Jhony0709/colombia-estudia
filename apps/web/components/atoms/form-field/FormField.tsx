/**
 * FormField atom.
 * SSOT: reference/03-ui/accesibilidad.md:45
 *
 * Composes Label + Input + error/hint with proper ARIA associations.
 * Uses FormFieldContext instead of cloneElement per correction #5.
 */

'use client';

import {
  createContext,
  useContext,
  useId,
  forwardRef,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Info } from '@/components/atoms/icon';
import { Label } from '../label';
import { Tooltip } from '../tooltip';
import { Input, type InputProps } from '../input';
import { DatePicker, Select as FxSelect, Textarea as FxTextarea } from '@fluxus-ui/ui/react';
import { cn } from '@/lib/utils';

// ─────────────────────────── Context ───────────────────────────

interface FormFieldContextValue {
  inputId: string;
  errorId: string;
  hintId: string;
  hasError: boolean;
  required: boolean;
  describedBy: string | undefined;
}

const FormFieldContext = createContext<FormFieldContextValue | null>(null);

/**
 * Hook for child inputs to consume FormField context.
 * Returns props to spread on the input element.
 */
export function useFormField() {
  const ctx = useContext(FormFieldContext);
  if (!ctx) {
    throw new Error('useFormField must be used within FormField');
  }
  return {
    id: ctx.inputId,
    'aria-describedby': ctx.describedBy,
    'aria-invalid': ctx.hasError || undefined,
    'aria-required': ctx.required || undefined,
    hasError: ctx.hasError,
  };
}

// ─────────────────────────── Component ───────────────────────────

export interface FormFieldProps {
  /** Field label text */
  label: string;
  /** Field name (for form submission) */
  name: string;
  /** Error message to display */
  error?: string;
  /** Hint text displayed below input (hidden when error shown) */
  hint?: string;
  /**
   * Dónde va la ayuda (19/9). `below`: párrafo bajo el campo. `icon`: un icono de información
   * junto a la etiqueta con la ayuda en tooltip, para formularios en fila donde el párrafo
   * desalinea los campos (los filtros de Personas). En los dos casos el texto sigue en el DOM
   * y enlazado por `aria-describedby`: el icono es un atajo de ratón, no la única vía.
   */
  hintPlacement?: 'below' | 'icon';
  /** Mark field as required (adds visual asterisk and aria-required) */
  required?: boolean;
  /** Child input component (should use useFormField hook) */
  children: ReactNode;
  /** Additional className for wrapper */
  className?: string;
}

/**
 * Form field wrapper that connects label, input, error, and hint.
 *
 * Features:
 * - Auto-generates unique IDs using useId
 * - Provides context for child inputs via useFormField hook
 * - Proper aria-describedby connecting error/hint to input
 * - Error message with role="alert"
 * - Required indicator (visual + aria-required)
 */
export function FormField({
  label,
  hintPlacement = 'below',
  name,
  error,
  hint,
  required = false,
  children,
  className,
}: FormFieldProps) {
  const uniqueId = useId();
  const inputId = `${uniqueId}-${name}`;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const hasError = !!error;
  const describedBy =
    [hasError && errorId, hint && !hasError && hintId].filter(Boolean).join(' ') || undefined;

  const contextValue: FormFieldContextValue = {
    inputId,
    errorId,
    hintId,
    hasError,
    required,
    describedBy,
  };

  return (
    <FormFieldContext.Provider value={contextValue}>
      <div className={cn('space-y-1', className)}>
        {hint && hintPlacement === 'icon' ? (
          <span className="flex items-center gap-1">
            <Label htmlFor={inputId} required={required}>
              {label}
            </Label>
            <Tooltip label={hint} side="top">
              {/* Solo ratón: el lector ya recibe la ayuda por aria-describedby al enfocar el campo. */}
              <span
                aria-hidden="true"
                tabIndex={-1}
                className="text-text-subtle hover:text-text inline-flex cursor-help"
              >
                <Info className="size-3.5" />
              </span>
            </Tooltip>
          </span>
        ) : (
          <Label htmlFor={inputId} required={required}>
            {label}
          </Label>
        )}
        {children}
        {hint && !hasError && (
          <p
            id={hintId}
            className={cn('type-caption text-text-muted', hintPlacement === 'icon' && 'sr-only')}
          >
            {hint}
          </p>
        )}
        {hasError && (
          <p id={errorId} role="alert" className="type-caption text-status-error-base">
            {error}
          </p>
        )}
      </div>
    </FormFieldContext.Provider>
  );
}

// ─────────────────────────── FormInput ───────────────────────────

export interface FormInputProps extends Omit<InputProps, 'id' | 'hasError'> {
  /** Field name (for form submission) */
  name: string;
}

/**
 * Input that automatically connects to FormField context.
 *
 * Must be used within a FormField. Automatically receives:
 * - id from context
 * - aria-describedby from context
 * - aria-invalid from context
 * - aria-required from context
 * - hasError from context
 */
export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(({ name, ...props }, ref) => {
  const fieldProps = useFormField();
  return <Input ref={ref} name={name} {...fieldProps} {...props} />;
});

FormInput.displayName = 'FormInput';

// ─────────────────────────── FormSelect ───────────────────────────

export interface FormSelectProps extends Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'id' | 'size'
> {
  /** Field name (for form submission) */
  name: string;
  /** Options to render */
  children: ReactNode;
}

/**
 * Native select that connects to FormField context.
 *
 * Native on purpose: it is the control every screen reader, every mobile keyboard and every
 * autofill already knows. Same wiring as FormInput (id, describedby, invalid, required).
 */
export const FormSelect = forwardRef<HTMLSelectElement, FormSelectProps>(
  ({ name, children, ...props }, ref) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { hasError, ...aria } = useFormField();

    return (
      <FxSelect ref={ref} name={name} {...aria} {...props} size="md">
        {children}
      </FxSelect>
    );
  }
);

FormSelect.displayName = 'FormSelect';

// ─────────────────────────── FormTextarea ───────────────────────────

export interface FormTextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  /** Field name (for form submission) */
  name: string;
}

/**
 * Textarea nativo conectado al contexto de FormField (25/9; era deuda desde el 18/9). El
 * mismo cableado que FormInput: id, describedby, invalid, required. Crece con `rows`, no con
 * el texto: para un párrafo o dos, no para un editor.
 */
export const FormTextarea = forwardRef<HTMLTextAreaElement, FormTextareaProps>(
  ({ name, ...props }, ref) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { hasError, ...aria } = useFormField();

    return <FxTextarea ref={ref} name={name} {...aria} {...props} size="md" />;
  }
);

FormTextarea.displayName = 'FormTextarea';

// ─────────────────────────── FormDate ───────────────────────────

export interface FormDateProps {
  /** Field name (for form submission): va en un `<input type="hidden">`. */
  name: string;
  /** YYYY-MM-DD; `''` es vacío. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  min?: string;
  max?: string;
  /** Sin valor, el mes en que abre el calendario: YYYY-MM-DD o YYYY-MM. */
  startAt?: string;
  /** `bday` deja que el navegador la llene (fecha de nacimiento). */
  autoComplete?: string;
  disabled?: boolean;
}

/**
 * Fecha (fase 6 de plan/14-fluxus-web.md): el `DatePicker` de Fluxus, que se escribe
 * (dd/mm/aaaa o YYYY-MM-DD) o se elige en el calendario. Si el campo no es obligatorio se
 * puede borrar con su botón; vaciar el texto también lo vacía.
 */
export function FormDate({ value, defaultValue, ...props }: FormDateProps) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { hasError, ...aria } = useFormField();

  return (
    <DatePicker
      {...aria}
      {...props}
      value={value === undefined ? undefined : value || null}
      defaultValue={defaultValue || null}
      locale="es-CO"
      editable
      clearable={!aria['aria-required']}
      placeholder="dd/mm/aaaa"
      labels={{
        open: 'Elegir en el calendario',
        clear: 'Borrar la fecha',
        previous: 'Mes anterior',
        next: 'Mes siguiente',
        month: 'elegir el mes',
        year: 'elegir el año',
        previousYear: 'Año anterior',
        nextYear: 'Año siguiente',
        previousYears: 'Años anteriores',
        nextYears: 'Años siguientes',
      }}
      size="md"
    />
  );
}
