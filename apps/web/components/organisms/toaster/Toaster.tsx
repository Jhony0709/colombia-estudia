'use client';

/**
 * Toasts: avisos que aparecen, dicen lo suyo y se van (24/9, Jhonny: «la sección avisos
 * debe funcionar como un toast de información dependiendo lo que se quiera mostrar,
 * success o errores o información»).
 *
 * Es el toaster de Fluxus (plan/14-fluxus-web.md, fase 4): región viva (`role="status"` o
 * `role="alert"` para los errores), pausa al pasar el ratón o enfocar, la palabra de la
 * gravedad antes del título (`toneLabels`) y un icono por tono.
 *
 * Reglas de la casa: la palabra dice la gravedad (el icono y el color solo la hacen visible
 * de lejos); un error no se va solo —se cierra— porque lo que impide seguir no puede
 * desaparecer antes de leerse; éxito e información se van a los seis segundos. Un solo `ToastProvider` en el layout raíz; `useToast()` en cualquier cliente.
 */

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  ToastProvider as FxToastProvider,
  useToast as useFxToast,
  type ToastTone,
} from '@fluxus-ui/ui/react';

export type ToastSeverity = 'success' | 'error' | 'warning' | 'info';

export interface ToastInput {
  severity: ToastSeverity;
  title: string;
  description?: string;
  /** Una acción, con nombre propio. `altText` es lo que oye quien no la ve como botón. */
  action?: { label: string; altText?: string; onClick: () => void };
  /** Milisegundos antes de irse. Un error no se va solo. */
  duration?: number;
  /**
   * Clave para no repetir: un toast con la misma clave sustituye al anterior en vez de
   * apilarse (validaciones que corren cada pocos segundos).
   */
  key?: string;
}

interface ToastContextValue {
  toast: (input: ToastInput) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE: Record<ToastSeverity, ToastTone> = {
  success: 'success',
  info: 'info',
  warning: 'warning',
  error: 'danger',
};

const DEFAULT_MS: Record<ToastSeverity, number> = {
  success: 6_000,
  info: 6_000,
  warning: 10_000,
  error: 0,
};

export function ToastProvider({
  children,
  labels,
}: {
  children: ReactNode;
  /** Textos accesibles: nombre de la región, «Cerrar» y la palabra de cada gravedad. */
  labels: { region: string; close: string; severity: Record<ToastSeverity, string> };
}) {
  return (
    <FxToastProvider
      label={labels.region}
      closeLabel={labels.close}
      toneLabels={{
        success: labels.severity.success,
        info: labels.severity.info,
        warning: labels.severity.warning,
        danger: labels.severity.error,
      }}
    >
      <Bridge>{children}</Bridge>
    </FxToastProvider>
  );
}

function Bridge({ children }: { children: ReactNode }) {
  const fx = useFxToast();
  const value = useMemo<ToastContextValue>(
    () => ({
      toast: (input) =>
        fx.show({
          title: input.title,
          body: input.description,
          tone: TONE[input.severity],
          key: input.key,
          duration: input.duration ?? DEFAULT_MS[input.severity],
          action: input.action && {
            label: input.action.label,
            altText: input.action.altText,
            onAction: input.action.onClick,
          },
        }),
      dismiss: fx.dismiss,
    }),
    [fx]
  );
  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
