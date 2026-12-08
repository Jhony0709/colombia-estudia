/**
 * Dark theme color values.
 * SSOT: reference/03-ui/tokens.md
 *
 * Mismo tono que el claro (214°). El acento es el azul claro ALBA, `#60A5FA`, con texto oscuro
 * encima: el `#2563EB` del claro no se ve sobre un lienzo oscuro.
 */
import type { SemanticColorTokens } from '../contract/semantic-tokens';

export const darkColors: SemanticColorTokens = {
  surface: {
    canvas: '#0B1220',
    base: '#151E2E',
    sunken: '#0F1827',
    raised: '#1E2A3D',
    note: '#3A2A08',
  },
  text: {
    default: '#F6F8FB',
    muted: '#A2B1C4',
    // Igual que `muted`: en oscuro, bajar más rompería el 4.5:1 y `text.subtle` también
    // se usa para deshabilitado, que tiene que seguir siendo legible.
    subtle: '#A2B1C4',
    onAccent: '#08101C',
    link: '#60A5FA',
  },
  accent: {
    base: '#60A5FA',
    hover: '#93C5FD',
    active: '#BFDBFE',
  },
  border: {
    default: '#7B8CA3',
    muted: '#2A374A',
  },
  status: {
    success: {
      base: '#34D07A',
      muted: '#0C3520',
      onBase: '#08101C',
    },
    warning: {
      base: '#F5B93C',
      muted: '#3A2A08',
      onBase: '#08101C',
    },
    error: {
      base: '#F26D6D',
      muted: '#3A0F0F',
      onBase: '#08101C',
    },
    info: {
      base: '#60A5FA',
      muted: '#12305E',
      onBase: '#08101C',
    },
    locked: {
      base: '#9FADBE',
      muted: '#1B2432',
      onBase: '#08101C',
    },
    legacy: {
      base: '#F0A93C',
      muted: '#3A2A08',
      onBase: '#08101C',
    },
  },
  focus: {
    ring: '#60A5FA',
  },
  brand: {
    // Los mismos en los dos temas: son la marca, no colores semánticos.
    yellow: '#FBBF24',
    onYellow: '#0C1522',
    navy: '#0D2B5B',
    onNavy: '#FFFFFF',
    onNavyMuted: '#BFDBFE',
    sky: '#60A5FA',
  },
};
