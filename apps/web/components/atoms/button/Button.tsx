'use client';

/**
 * Button atom.
 * SSOT: reference/03-ui/layout-y-componentes.md
 *
 * Desde el 3/12 pinta el `Button` de Fluxus (plan/14-fluxus-web.md) con la API y las reglas de
 * ALBA de siempre: `primary` por defecto, `quiet` (en Fluxus, `ghost`), `asChild` para un enlace
 * con forma de botón, y `type` nativo (`submit` si no se dice: Fluxus pone `button`).
 *
 * El deshabilitado cambia el FONDO, no la opacidad (`globals.css`, `.alba-button`): hasta el 18/9
 * solo cambiaba el texto y un primario deshabilitado quedaba en 1.05:1 en oscuro. `quiet` no gana
 * fondo al deshabilitarse: se volvería un botón relleno justo cuando deja de ser pulsable.
 */

import {
  Children,
  type ButtonHTMLAttributes,
  type ElementType,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Button as FxButton } from '@fluxus-ui/ui/react';
import { cn } from '@/lib/utils';

const FX_VARIANT = { primary: 'primary', secondary: 'secondary', quiet: 'ghost' } as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof FX_VARIANT | null;
  size?: 'default' | 'lg' | null;
  /** Render as child element (for links styled as buttons) */
  asChild?: boolean;
  /** Show loading spinner */
  loading?: boolean;
  children: ReactNode;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  type,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const classes = cn(
    'alba-button type-label min-h-touch min-w-touch',
    size === 'lg' ? 'px-6' : 'px-4',
    isDisabled && 'pointer-events-none',
    className
  );
  const shared = {
    variant: FX_VARIANT[variant ?? 'primary'],
    size: 'md' as const,
    loading,
    'aria-disabled': isDisabled || undefined,
  };

  if (asChild) {
    // `disabled` no vale en un enlace: lo dicen `aria-disabled` y `tabIndex=-1`.
    const child = Children.only(children) as ReactElement<{
      className?: string;
      children?: ReactNode;
    }>;
    const { className: childClass, children: inner, ...childProps } = child.props;
    return (
      <FxButton
        as={child.type as ElementType}
        {...childProps}
        {...props}
        {...shared}
        className={cn(classes, childClass)}
        tabIndex={isDisabled ? -1 : undefined}
      >
        {inner}
      </FxButton>
    );
  }

  return (
    <FxButton
      {...props}
      {...shared}
      type={type ?? 'submit'}
      disabled={isDisabled}
      className={classes}
    >
      {children}
    </FxButton>
  );
}
