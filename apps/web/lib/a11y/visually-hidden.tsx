/**
 * Visually hidden content for screen readers.
 * SSOT: reference/03-ui/accesibilidad.md
 *
 * Use for accessible labels that should not be visible.
 */

import { type ReactNode } from 'react';

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}
