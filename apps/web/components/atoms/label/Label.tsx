/**
 * Label atom.
 * SSOT: reference/03-ui/accesibilidad.md
 *
 * Native label. The visual asterisk is for sighted users;
 * screen readers get required state from aria-required on the associated input.
 */

import { forwardRef, type LabelHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  /** Show visual asterisk for required fields (screen readers use aria-required on input) */
  required?: boolean;
}

/**
 * Accessible label component.
 *
 * Use htmlFor to associate with form controls. The required prop adds a visual
 * asterisk; the actual required state should be set via aria-required on the input.
 */
export const Label = forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required, children, ...props }, ref) => (
    // eslint-disable-next-line jsx-a11y/label-has-associated-control -- el `htmlFor` llega en las props
    <label ref={ref} className={cn('type-body-emphasis text-text', className)} {...props}>
      {children}
      {required && (
        <span aria-hidden="true" className="text-status-error-base ml-1">
          *
        </span>
      )}
    </label>
  )
);

Label.displayName = 'Label';
