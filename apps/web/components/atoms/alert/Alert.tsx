/**
 * Alert atom.
 * SSOT: reference/03-ui/accesibilidad.md
 *
 * Accessible alert component with severity-based styling and icons.
 * Uses role="alert" for errors (urgent), role="status" for others (polite).
 */

import type { ReactNode } from 'react';
import { Message } from '@fluxus-ui/ui/markup';
import { CheckCircle, AlertTriangle, XCircle, Info } from '@/components/atoms/icon';

export type AlertSeverity = 'success' | 'warning' | 'error' | 'info';

// El tono de Fluxus y el icono de ALBA: la forma del icono dice la severidad sin depender del color (3/12).
const severityConfig: Record<
  AlertSeverity,
  { tone: 'success' | 'warning' | 'danger' | 'info'; Icon: typeof Info }
> = {
  success: { tone: 'success', Icon: CheckCircle },
  warning: { tone: 'warning', Icon: AlertTriangle },
  error: { tone: 'danger', Icon: XCircle },
  info: { tone: 'info', Icon: Info },
};

export interface AlertProps {
  /** Alert severity determines styling and ARIA role */
  severity: AlertSeverity;
  /** Alert content */
  children: ReactNode;
  /** Additional className */
  className?: string;
}

/** `Message` de Fluxus pone el rol: `alert` si es `danger`, `status` en lo demás. */
export function Alert({ severity, children, className }: AlertProps) {
  const { tone, Icon } = severityConfig[severity];

  return (
    <Message tone={tone} className={className}>
      <div className="flex gap-3">
        <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
        <div className="type-body">{children}</div>
      </div>
    </Message>
  );
}
