/**
 * Light theme color values.
 * SSOT: reference/03-ui/tokens.md
 *
 * Paleta ALBA desde el 2/12 (reference/03-ui/tokens.md, «Marca ALBA»). Los neutros siguen saliendo
 * del tono 214° a saturación baja (rediseño del 18/9): un gris inventado delata una pantalla
 * generada, uno derivado de la marca se lee como decidido.
 *
 * Todos los pares del contrato se verifican con `contrastRatio` y `contrastPairs`.
 */
import type { SemanticColorTokens } from '../contract/semantic-tokens';

export const lightColors: SemanticColorTokens = {
  surface: {
    // Gris Claro del manual de marca, tal cual.
    canvas: '#F3F5F8',
    base: '#FFFFFF',
    // Un escalón por debajo del lienzo, para que el pozo siga leyéndose como pozo.
    sunken: '#EAEEF4',
    raised: '#FFFFFF',
    note: '#FEF4DC',
  },
  text: {
    default: '#0C1522',
    muted: '#495A70',
    subtle: '#566579',
    onAccent: '#FFFFFF',
    // `#2563EB` da 4.44 sobre `surface.sunken`: el link va un paso más oscuro.
    link: '#1D4ED8',
  },
  accent: {
    base: '#2563EB',
    // Más oscuro y no más claro: el blanco encima gana contraste al pasar el puntero.
    hover: '#1D4ED8',
    active: '#0D2B5B',
  },
  border: {
    // Delimita algo interactivo: mantiene 3:1 sobre `surface.base` (4.36).
    default: '#6B7A90',
    // Agrupa. Pelo, sin contraste exigido: no debe competir con el contenido.
    muted: '#DDE3EC',
  },
  status: {
    success: {
      // Bajado de #15803D el 18/9, por lo mismo que `warning`: sobre `success.muted` daba
      // 4.57 con un mínimo de 4.5 en cuanto la píldora de estado entró al contrato. Ahora
      // 5.27, y el blanco encima pasa de 5.02 a 5.79.
      base: '#137537',
      muted: '#DCFCE7',
      onBase: '#FFFFFF',
    },
    warning: {
      // Ámbar oscurecido a naranja quemado: el #CA8A04 anterior obligaba a texto oscuro
      // encima y dejaba el chip con menos contraste que sus hermanos.
      //
      // Bajado otro escalón el 18/9, de #B45309 a #A94D08, al entrar la píldora de estado
      // (`atoms/badge`) al contrato: sobre `warning.muted` daba **4.51 con un mínimo de
      // 4.5**, la misma clase de margen que ya pasó con `border.default` en oscuro. Ahora da
      // 5.03, y de paso el blanco sobre el naranja sube de 5.02 a 5.60.
      base: '#A94D08',
      muted: '#FEF3C7',
      onBase: '#FFFFFF',
    },
    error: {
      base: '#BE1D1D',
      muted: '#FDE7E7',
      onBase: '#FFFFFF',
    },
    info: {
      // La familia del acento; `#2563EB` sobre su fondo suave daría 4.24.
      base: '#1D4ED8',
      muted: '#DBEAFE',
      onBase: '#FFFFFF',
    },
    locked: {
      base: '#5F6B7A',
      muted: '#EEF1F5',
      onBase: '#FFFFFF',
    },
    legacy: {
      base: '#92400E',
      muted: '#FEF3C7',
      onBase: '#FFFFFF',
    },
  },
  focus: {
    // El anillo va con `outline-offset: 3px` (globals.css), así que nunca está sobre el
    // botón sino sobre la superficie que lo rodea; lo que se mide es ring / superficies.
    // Navy ALBA: misma familia que el acento, otra luminosidad.
    ring: '#0D2B5B',
  },
  brand: {
    // Amarillo Sol. Decorativo (logo, subrayado corto de títulos de área) y fondo del CTA de la
    // web pública. Nunca texto, icono ni único indicador de estado: 1.67:1 sobre blanco.
    yellow: '#FBBF24',
    // Lo único que puede ir escrito sobre el amarillo.
    onYellow: '#0C1522',
    // Navy ALBA: cabeceras de marca y bloques oscuros.
    navy: '#0D2B5B',
    onNavy: '#FFFFFF',
    onNavyMuted: '#BFDBFE',
    // Azul claro ALBA: solo en las olas y formas de la marca.
    sky: '#60A5FA',
  },
};
