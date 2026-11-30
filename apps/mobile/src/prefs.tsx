import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';

/** Los ajustes del Perfil: en el teléfono, no en la cuenta (reference/03-ui/movil.md, 30/11). */
export type Appearance = 'system' | 'light' | 'dark';
export interface Prefs {
  appearance: Appearance;
  /** Las transcripciones del tema llegan abiertas. */
  transcripts: boolean;
}

const KEY = 'alba.prefs';
const DEFAULTS: Prefs = { appearance: 'system', transcripts: false };

function parse(raw: string | null): Prefs {
  try {
    const saved = raw ? (JSON.parse(raw) as Partial<Prefs>) : {};
    return {
      appearance:
        saved.appearance === 'light' || saved.appearance === 'dark' ? saved.appearance : 'system',
      transcripts: saved.transcripts === true,
    };
  } catch {
    return DEFAULTS;
  }
}

interface PrefsValue {
  prefs: Prefs;
  set: (patch: Partial<Prefs>) => void;
}

const PrefsContext = createContext<PrefsValue>({ prefs: DEFAULTS, set: () => undefined });

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then(parse, () => DEFAULTS)
      .then(setPrefs);
  }, []);
  const value = useMemo<PrefsValue>(() => {
    const now = prefs ?? DEFAULTS;
    return {
      prefs: now,
      set: (patch) => {
        const next = { ...now, ...patch };
        setPrefs(next);
        SecureStore.setItemAsync(KEY, JSON.stringify(next)).catch(() => undefined);
      },
    };
  }, [prefs]);
  // Un instante, mientras se lee: así no se pinta una vez con el modo equivocado.
  if (prefs === null) return null;
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export const usePrefs = () => useContext(PrefsContext);
