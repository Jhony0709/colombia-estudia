/**
 * Los colores del tema de la app salen de `packages/design-tokens` (2/12).
 * SSOT: reference/03-ui/tokens.md, «Tema nativo».
 *
 * Reescribe los colores y la semilla del acento de `apps/mobile/theme/alba.tokens.json`; lo demás
 * del fichero (tipografía, radios) se queda. Después, `pnpm --filter mobile theme` genera `alba.ts`.
 * Con `--check` no escribe: falla si el fichero no coincide.
 *
 *   pnpm --filter @colombia-estudia/scripts theme:native [--check]
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dark, light } from '../../design-tokens/src/values';
import type { SemanticColorTokens } from '../../design-tokens/src/contract/semantic-tokens';

const FILE = fileURLToPath(new URL('../../../apps/mobile/theme/alba.tokens.json', import.meta.url));

type Pick = (c: SemanticColorTokens) => string;

/** Nombre en Fluxus ← token de ALBA (tabla de reference/03-ui/tokens.md). */
const BY_MODE: Record<string, Pick> = {
  'surface.page': (c) => c.surface.canvas,
  'surface.base': (c) => c.surface.base,
  'surface.raised': (c) => c.surface.raised,
  'surface.sunken': (c) => c.surface.sunken,
  'text.default': (c) => c.text.default,
  'text.muted': (c) => c.text.muted,
  'text.disabled': (c) => c.text.subtle,
  'text.accent': (c) => c.text.link,
  'text.on-accent': (c) => c.text.onAccent,
  'accent.9': (c) => c.accent.base,
  'accent.10': (c) => c.accent.hover,
  'border.default': (c) => c.border.muted,
  'border.control': (c) => c.border.default,
  'focus.ring': (c) => c.focus.ring,
  'state.success.solid': (c) => c.status.success.base,
  'state.success.subtle': (c) => c.status.success.muted,
  'state.success.text': (c) => c.status.success.base,
  'state.warning.solid': (c) => c.status.warning.base,
  'state.warning.subtle': (c) => c.status.warning.muted,
  'state.warning.text': (c) => c.status.warning.base,
  'state.danger.solid': (c) => c.status.error.base,
  'state.danger.subtle': (c) => c.status.error.muted,
  'state.danger.text': (c) => c.status.error.base,
  'state.info.solid': (c) => c.status.info.base,
  'state.info.subtle': (c) => c.status.info.muted,
  'state.info.text': (c) => c.status.info.base,
  'app.surface.note': (c) => c.surface.note,
  'app.status.locked.base': (c) => c.status.locked.base,
  'app.status.locked.muted': (c) => c.status.locked.muted,
  'app.status.locked.on-base': (c) => c.status.locked.onBase,
};

/** La marca: la misma en los dos modos. */
const BRAND: Record<string, Pick> = {
  'app.brand.yellow': (c) => c.brand.yellow,
  'app.brand.on-yellow': (c) => c.brand.onYellow,
  'app.brand.navy': (c) => c.brand.navy,
  'app.brand.on-navy': (c) => c.brand.onNavy,
  'app.brand.on-navy-muted': (c) => c.brand.onNavyMuted,
  'app.brand.sky': (c) => c.brand.sky,
  'app.brand.blue': (c) => c.accent.base,
};

// OKLab (Björn Ottosson), con los mismos redondeos que el fichero: L y C a 4 decimales, H a 2.
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const round = (v: number, d: number) => Number(v.toFixed(d));

function hexToOklch(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)) as [
    number,
    number,
    number,
  ];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const H = (Math.atan2(B, A) * 180) / Math.PI;
  return [round(L, 4), round(Math.hypot(A, B), 4), round(H < 0 ? H + 360 : H, 2)];
}

function oklchToHex([L, C, H]: [number, number, number]): string {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${rgb
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, gam(v))) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
}

function color(hex: string) {
  const components = hexToOklch(hex);
  if (oklchToHex(components) !== hex.toLowerCase()) {
    throw new Error(`${hex} no vuelve al mismo hex (${oklchToHex(components)})`);
  }
  return { colorSpace: 'oklch', components };
}

type Node = Record<string, unknown>;

function at(doc: Node, path: string): Node {
  let node = doc;
  for (const key of path.split('.')) node = (node[key] ??= {}) as Node;
  return node;
}

const doc = JSON.parse(readFileSync(FILE, 'utf8')) as Node;
const before = JSON.stringify(doc);

doc.$description =
  'ALBA Futuro Educativo para @fluxus-ui/native. Los colores los escribe packages/scripts/theme/native.ts desde packages/design-tokens/src/values: no se editan a mano. Equivalencias en reference/03-ui/tokens.md, «Tema nativo».';

for (const [path, pick] of Object.entries(BY_MODE)) {
  const node = at(doc, path);
  node.$value = color(pick(light));
  node.$extensions = { 'dev.fluxus': { dark: color(pick(dark)) } };
}
for (const [path, pick] of Object.entries(BRAND)) {
  const node = at(doc, path);
  node.$value = color(pick(light));
  delete node.$extensions;
}
// El rojo dejó de ser color de marca (2/12).
delete (at(doc, 'app.brand') as Node).red;

// La semilla da el tono de la rampa derivada (accent.1–8, 11, 12). Con el croma del acento
// (0.22) siete pasos salen de sRGB y el validador avisa; con 0.17, ninguno.
const SEED_CHROMA_MAX = 0.17;
const [, accentC, accentH] = hexToOklch(light.accent.base);
at(doc, 'seed.accent.h').$value = Math.round(accentH);
at(doc, 'seed.accent.c').$value = Math.min(round(accentC, 2), SEED_CHROMA_MAX);

if (process.argv.includes('--check')) {
  if (JSON.stringify(doc) !== before) {
    console.error(`${FILE} no coincide con packages/design-tokens: ejecuta theme:native`);
    process.exit(1);
  }
  console.log('alba.tokens.json coincide con packages/design-tokens');
} else {
  writeFileSync(FILE, `${JSON.stringify(doc, null, 2)}\n`);
  console.log(`${FILE} escrito; falta pnpm --filter mobile theme y prettier`);
}
