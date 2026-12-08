'use client';

/**
 * Input atom.
 * SSOT: reference/03-ui/accesibilidad.md, reference/03-ui/tokens.md
 *
 * El `Input` de Fluxus con la API de ALBA (plan/14-fluxus-web.md, fase 3). El pozo, el
 * deshabilitado sin opacidad y el foco vienen de `globals.css`.
 */

import { forwardRef, type InputHTMLAttributes } from 'react';
import { Input as FxInput } from '@fluxus-ui/ui/react';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** Borde de error: lo mismo que `aria-invalid`. */
  hasError?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ hasError, type = 'text', ...props }, ref) => (
    <FxInput ref={ref} type={type} aria-invalid={hasError || undefined} {...props} size="md" />
  )
);

Input.displayName = 'Input';
