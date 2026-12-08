# 03 — Tokens (contrato)

Este doc es el **contrato** que implementa `packages/design-tokens`. Los nombres son
definitivos; los valores se verifican con el test de contraste. `DESIGN.md` en la raíz es el mapa; esto es la lista.

## Principios

- Semántico, nunca literal: `surface.base`, no `white`; `status.overdue`, no `red-600`.
- **Los neutros se derivan del tono del acento (214°) a saturación muy baja.** No son grises
  genéricos: un gris inventado delata una pantalla generada; uno derivado de la marca se lee
  como una decisión. Rediseño del 18/9.
- Cada token tiene valor claro y oscuro. Un componente no sabe en qué modo está.
- Cada par texto/fondo declarado aquí tiene su ratio calculado y un test que lo verifica.
- Los estados del dominio son tokens de primera clase: el "con cuota vencida" y el
  "bloqueado" no se improvisan con un rojo.

## Superficies

| Token            | Uso                                      |
| ---------------- | ---------------------------------------- |
| `surface.canvas` | Fondo de pantalla                        |
| `surface.base`   | Cards, paneles, el player                |
| `surface.sunken` | Pozos: chips, barras de progreso, campos |
| `surface.raised` | Diálogos, menús                          |
| `surface.note`   | Fondo de los avisos `role="note"`        |

## Texto

`text.default` · `text.muted` (metadatos) · `text.subtle` (deshabilitado, ≥ 4.5:1 igualmente
sobre `surface.base`) · `text.onAccent` · `text.link` (subrayado siempre; el color no basta).

## Acento y estado

| Token            | Significado                                                                                                                     | Siempre acompañado de                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `accent.base`    | Acción principal, activo, "siguiente"                                                                                           | —                                           |
| `status.success` | Completado, aprobado, al día                                                                                                    | icono check + texto                         |
| `status.warning` | Cuota próxima, tiempo < 5 min                                                                                                   | icono + texto                               |
| `status.error`   | Cuota vencida, reprobado, tiempo vencido                                                                                        | icono + texto                               |
| `status.info`    | Financiado por aliado, en acuerdo de pago                                                                                       | icono + texto                               |
| `status.locked`  | Tema bloqueado en progresión lineal                                                                                             | icono candado + "Se habilita al completar…" |
| `status.legacy`  | ~~Contenido pendiente de conversión~~ — sin consumidor desde el 18/9; el token sigue en el contrato y en la prueba de contraste | `role="note"` con texto                     |

Cada `status.*` tiene `.base`, `.muted` (fondo suave) y `.onBase` (texto encima).

Añadidos en la fase 1 (15/9) porque el contrato no tenía estados interactivos ni bordes y el
primer átomo los necesitó (`// AMBIGUO`): `accent.hover` y `accent.active` (fondo del botón
primario en hover/active; `text.onAccent` sigue ≥ 4.5:1 sobre ambos), `surface.hover` (fondo de
filas y botones secundarios en hover), `border.default` (≥ 3:1 sobre `surface.base`, 1.4.11) y
`border.muted` (separadores no informativos, sin exigencia de contraste). Deshabilitado no usa
opacidad: `surface.sunken` + `text.subtle`.

## Tipografía (rol → uso)

`display` (título de área) · `heading` (título de tema, `h1`) · `subheading` (`h2`) · `body`
(lectura larga: el Markdown se renderiza en `body`, mínimo 16 px en móvil, line-height 1.5)
· `data` tabular (notas, cuotas, cronómetro: `font-variant-numeric: tabular-nums`) ·
`caption` (metadatos) · `overline` (etiquetas de sección, mayúsculas con tracking) ·
`label` (texto dentro de un control: botón, chip, pestaña) · `body-emphasis` (tamaño de
`body`, peso 600 — la única forma de destacar sin cambiar de rol; prohibido `font-medium`
y compañía sobre un rol). Fórmulas: MathML hereda `body`.

**Familia** (`font.sans`): Atkinson Hyperlegible Next, self-hosted en
`apps/web/app/fonts/`, expuesta como `--font-sans`. Es un token: el respaldo es el stack
del sistema, así que si la variable no existe nada se rompe. `data` depende de la feature
`tnum` de la fuente — verificarla antes de cambiar de familia
(`apps/web/app/fonts/README.md`).

**Títulos** (`font.heading`, 2/12): Lexend en `display`, `heading` y `subheading`, la letra de la
marca ALBA; Atkinson en todo lo demás (lectura, controles, cifras), que es donde importan la
legibilidad y `tnum`. En la web es `--font-heading`, que apunta a la Lexend de
`apps/web/app/fonts/site.ts` y cae a `--font-sans` si no carga; en la app, `LEXEND` de
`apps/mobile/src/ui/brand.tsx`. Pesos: 700 en `display`, 600 en `heading` y `subheading`.
Una cifra en un rol de título lleva `tabular-nums` y entonces vuelve a Atkinson
(`.type-heading.tabular-nums` y sus pares, en el plugin): Lexend no tiene `tnum`.

**Interlineado**: rampa monótona, el texto grande se aprieta y el pequeño se abre —
`display` 1.2 · `heading` 1.25 · `subheading` 1.3 · `body` 1.5 · `data` 1.5 ·
`caption` 1.5 · `label` 1.4 · `overline` 1.4. Ratios, nunca valores absolutos: el
interlineado tiene que escalar con `reading.fontScale` y con el zoom del navegador.

**Tracking**: solo donde corrige una distorsión óptica, calibrado para esta familia —
`display` −0.015em (el texto grande se ve suelto) · `caption` +0.01em · `label` +0.01em ·
`overline` +0.05em (mayúsculas). El resto, cero.

## Foco

`focus.ring` = color (≥ 3:1 contra cualquier superficie), grosor 3 px, offset 3 px. Un solo
`:focus-visible` global; ningún componente define el suyo. Nunca oculto por barras fijas.

## Espaciado, radios, tamaños

`space.{1,2,3,4,6,8,12}` en `rem` · `radius.{control,card,sheet,pill}` ·
`size.touchMin = 44px` (mínimo de toque, siempre) · `size.readingWidth = 68ch` (textos de
la interfaz) · `size.measure = 38rem` (4/10: el texto de un tema, ~75 caracteres de Atkinson a
17 px; `68ch` daba 95 porque `ch` mide el cero) · `elevation.{none,resting,floating,modal}`.

**Radios (18/9)**: `control` 8 · `card` 16 · `sheet` 20 · `pill`. Cuatro con rol distinto y no
uno para todo; entre 6 y 8 px la diferencia entre un control y una tarjeta no se veía. `card`
subió de 12 a 16 al pasar la aplicación a lienzo gris con tarjetas blancas: con fondo por
debajo, 12 px dejaba la tarjeta con aire de caja.

**`elevation.resting` (18/9)**: una sombra muy baja para la tarjeta en reposo. **La tarjeta
sigue agrupando por el borde**: en oscuro una sombra no se ve, así que si la agrupación
dependiera de ella, la tarjeta dejaría de agrupar al cambiar de tema. Quitar la sombra no
rompe nada; quitar el borde sí.

**Contraste medido (18/9)**: 35 pares × 2 temas = 70 comprobaciones, 0 fallos. Holgura mínima
**+0.53**. Los cinco pares nuevos son los de la píldora de estado (`atoms/badge`): el color
del estado sobre su propio fondo suave. Entraron al contrato porque medirlos una vez y
anotarlos en un comentario es lo que dejó `text.subtle / surface.sunken` en 1.05 durante
meses. Al añadirlos, `status.success.base` y `status.warning.base` bajaron un escalón en
claro: daban 4.57 y 4.51 sobre un mínimo de 4.5.

## Marca ALBA (2/12)

La marca es ALBA Futuro Educativo (tablero aprobado el 5/10, `docs/brand/alba-brand-board.png`);
el producto la adopta el 2/12 (PRODUCT_DECISIONS.md, «Fluxus también en la web, con la marca
ALBA»). Sustituye a la paleta de Colombia Estudia del 19/9 (`#0047BA`, `#0D2E6E`, `#F5C400`,
`#D72638`).

| Token               | Claro     | Oscuro    | De dónde sale                                                                     |
| ------------------- | --------- | --------- | --------------------------------------------------------------------------------- |
| `accent.base`       | `#2563EB` | `#60A5FA` | Azul ALBA; en oscuro, el azul claro del tablero                                   |
| `accent.hover`      | `#1D4ED8` | `#93C5FD` | Un paso más oscuro en claro (el blanco encima gana contraste)                     |
| `accent.active`     | `#0D2B5B` | `#BFDBFE` | Navy ALBA                                                                         |
| `text.link`         | `#1D4ED8` | `#60A5FA` | El azul de `#2563EB` da 4.44 sobre `surface.sunken`: el link sube un paso         |
| `status.info.base`  | `#1D4ED8` | `#60A5FA` | Lo mismo: `#2563EB` sobre `#DBEAFE` da 4.24                                       |
| `status.info.muted` | `#DBEAFE` | `#12305E` |                                                                                   |
| `focus.ring`        | `#0D2B5B` | `#60A5FA` | Navy: misma familia que el acento, otra luminosidad                               |
| `brand.navy`        | `#0D2B5B` | igual     | Cabeceras de marca y bloques oscuros                                              |
| `brand.onNavy`      | `#FFFFFF` | igual     | Texto sobre navy (13.87)                                                          |
| `brand.onNavyMuted` | `#BFDBFE` | igual     | Texto secundario sobre navy (9.76)                                                |
| `brand.sky`         | `#60A5FA` | igual     | Solo en las olas y formas de la marca                                             |
| `brand.yellow`      | `#FBBF24` | igual     | Amarillo Sol: logo, subrayado corto bajo el título de área, CTA de la web pública |
| `brand.onYellow`    | `#0C1522` | igual     | Lo único que se escribe sobre el amarillo (10.98)                                 |

- **El `#3B82F6` del tablero no entra**: da 3.68:1 sobre blanco (`docs/brand/README.md`).
- **El amarillo** sigue las reglas del 19/9: nunca texto, icono ni único indicador de estado, y
  nunca CTA dentro de la app (1.67 sobre blanco).
- **El rojo deja de ser de marca**: `brand.red` sale del contrato. Los errores siguen con
  `status.error`.
- **Los neutros no cambian**: salen del tono 214°, a 7° del azul ALBA (221°), y ya pasan el
  contrato. `surface.canvas` sigue en `#F3F5F8`, entre el `#F8FAFC` de la portada y el Gris Nube
  `#E5EAF2` del tablero.
- **El logo** vive en `apps/web/public/brand/` (`alba-*`, ver `docs/brand/README.md`) y se pinta
  con `atoms/brand-logo`: a color en claro y blanco en oscuro (`only-light` / `only-dark`).
- **La web pública tiene piel propia** (19/9): `apps/web/features/marketing/site.css` bajo `.site`,
  con Lexend y su escala; comparte lo no negociable (AA, foco visible, 44 px, HTML semántico).

Contrato tras el cambio: 38 pares × 2 temas (entran `brand.onNavy / brand.navy` y
`brand.onNavyMuted / brand.navy`), 0 fallos.

**Historia.** 19/9: paleta del manual de Colombia Estudia (`#0047BA`, Azul Oscuro `#0D2E6E`,
`#F5C400`, `#D72638`) y Lexend fuera del producto por `tnum`. 2/12: paleta ALBA y Lexend en
títulos.

## Tema (18/9)

**Claro por defecto; oscuro y «el de mi equipo» se eligen.** Antes mandaba
`prefers-color-scheme` y la aplicación obedecía al sistema operativo sin que nadie lo hubiera
decidido. Ahora el suelo es el claro (`:root`), `.dark` es la elección explícita y
`.theme-system` es lo único que activa la consulta de medios.

La elección va en la **cookie** `ce-theme` y la lee el layout raíz, que ya es `force-dynamic`:
el HTML sale del servidor con la clase puesta y no hay ni un fotograma del tema equivocado.
No se usa un `<script>` en línea que lea `localStorage` porque el middleware manda una CSP
con `nonce` y `strict-dynamic`, y porque la cookie evita el parpadeo sin ejecutar nada.
`color-scheme` acompaña a cada tema para que los `select`, la barra de desplazamiento y los
selectores de fecha que pinta el navegador vayan con el resto.

## Preferencias de lectura (variables que el usuario puede mover)

`reading.fontScale` (1 · 1.15 · 1.3) · `reading.lineHeight` (1.5 · 1.75 · 2) ·
`reading.width` (68ch · 56ch) · `reading.contrast` (normal · alto) · `reading.motion`
(sistema · reducido) · `reading.transcriptAlwaysVisible`. Se aplican como variables CSS en
el `html` desde `AccessibilityPreferencesProvider`; los tokens de texto y superficie las
respetan. Sin ellas se usa lo del sistema.

## Motion

`duration.{instant,fast,normal,slow}` · `easing.{standard,enter,exit}` · Doctrina en
`.claude/skills/motion-colombia-estudia`. `prefers-reduced-motion` = corte seco.

Añadidos el 6/10 (aprobados por Jhonny) para la coreografía de
`.claude/skills/experiencia-colombia-estudia`: `duration.stagger` (60ms, entre elementos de una
escalera, máximo seis), `duration.typeChar` (8ms por carácter del tecleo) y
`motion.distance.{sm,md}` (0.25rem · 0.5rem, cuánto sube una entrada).

Añadidos el 8/10 (pedido de Jhonny) para el resultado del cuestionario: `duration.breath`
(4800ms, una respiración completa, bajo los 5 s de WCAG 2.2.2) y `easing.overshoot`
(`cubic-bezier(0.34, 1.56, 0.64, 1)`, el rebote corto del éxito). Uso en `ResultMoment`.

**Movimiento reducido elegido en la plataforma** (6/10): la cookie `ce-motion=reduced` la lee el
layout raíz y pone `data-motion="reduced"` en `<html>` desde el servidor, como el tema; la
misma regla de corte seco de `prefers-reduced-motion` aplica bajo ese atributo.

## Tema nativo (27/11; generado desde el 2/12)

La app (`reference/03-ui/movil.md`) usa estos mismos valores con los nombres de Fluxus. **La fuente
es `packages/design-tokens/src/values`**; `pnpm --filter @colombia-estudia/scripts theme:native`
reescribe los colores de `apps/mobile/theme/alba.tokens.json` (OKLCH que vuelve al mismo hex) y la
semilla del acento, y `pnpm --filter mobile theme` genera `apps/mobile/theme/alba.ts`.
`apps/mobile/__tests__/theme.test.ts` comprueba que coinciden. Nadie edita los colores del JSON a
mano.

| ALBA                                 | Fluxus                                                |
| ------------------------------------ | ----------------------------------------------------- |
| `surface.canvas`                     | `surface.page`                                        |
| `surface.base`, `raised`, `sunken`   | los mismos                                            |
| `text.default`, `text.muted`         | los mismos                                            |
| `text.subtle`                        | `text.disabled`                                       |
| `text.link`                          | `text.accent`                                         |
| `text.onAccent`                      | `text.on-accent`                                      |
| `accent.base`                        | `accent.9` (y `accent.default`, `button.bg`)          |
| `accent.hover`                       | `accent.10`                                           |
| `border.muted`                       | `border.default`                                      |
| `border.default`                     | `border.control` (y `input.border`)                   |
| `focus.ring`                         | `focus.ring`, con `focus.width` y `focus.offset` de 3 |
| `status.{success,warning,info}.base` | `state.*.solid` y `state.*.text`                      |
| `status.{…}.muted`                   | `state.*.subtle`                                      |
| `status.error.*`                     | `state.danger.*`                                      |

- Sin sitio en Fluxus, en el mismo tema bajo `app.`: `surface.note`, `status.locked.*` y
  `brand.*`, en kebab (`onBase` → `on-base`, `onNavyMuted` → `on-navy-muted`). `app.brand.blue`
  es `accent.base` del claro. `accent.active` no pasa:
  los botones de Fluxus marcan la pulsación con escala.
- Tipografía: los tamaños de la escala de arriba (13, 14, 16, 18, 24 y 30); pesos 400, 600 y
  700; `label` y `heading` en 600. Radio de tarjeta 16, de control 8; objetivo táctil 44.
- El validador de Fluxus pasa; avisa de `accent.11` fuera de sRGB en oscuro, un paso derivado
  que ALBA no usa.

## Fluxus en la web (2/12)

Los componentes de Fluxus (`@fluxus-ui/ui`, `plan/14-fluxus-web.md`) pintan con estos mismos
valores, por la misma cadena que la app:

- **Tema.** `apps/web/app/fluxus/alba.css` se genera desde `apps/mobile/theme/alba.tokens.json`
  con `pnpm --filter @colombia-estudia/web theme:fluxus` (`apps/web/scripts/fluxus-theme.mjs`,
  `--check` para comprobar; `__tests__/unit/theme/fluxus-theme.test.ts` falla si no coincide).
  Orden al cambiar un color: `values/*.ts` → `theme:native` → `pnpm --filter mobile theme` →
  `theme:fluxus`. Nadie edita `alba.css` a mano.
- **Modo por atributo, no `light-dark()`.** `tokens-attr.css` y el tema en modo `attribute`: así
  Fluxus no depende de Safari 17.5. `<html>` lleva `data-fx-theme="alba"` y `data-fx-mode`
  (`light`, `dark`, o sin atributo con «el tema de mi equipo»), lo mismo que la clase de ALBA
  (`lib/theme/theme.ts`, `themeFxMode`; `applyTheme` cambia los dos).
- **Capas y orden.** Todo Fluxus entra por `@import` al principio de `globals.css`:
  `tokens-attr.css`, `fluxus/alba.css`, `engine.css`, `scales.css` y la hoja de cada componente
  que ya se use (`spinner.css` va con `button.css`: es el «cargando»). No en `app/layout.tsx`:
  Next no garantiza el orden entre imports de JavaScript. Tampoco el de las hojas en producción:
  pone las del paquete antes que las propias, así que una capa nueva de ALBA (como la antigua
  `alba.base`) quedaría por encima de Fluxus. `__tests__/unit/theme/fluxus-theme.test.ts` vigila
  el orden de los `@import` y que no haya capas propias fuera de `fx.*`.
- **Reset de Tailwind.** `@tailwind base` va en `@layer fx.reset.alba`, una subcapa del reset de
  Fluxus: queda por debajo de todo Fluxus en cualquier orden de hojas (cada hoja de Fluxus declara
  `fx.reset` primero, y los estilos directos de una capa ganan a sus subcapas). Las utilidades de
  Tailwind (sin capa) siguen ganando, así que un `className` sobre un componente de Fluxus lo
  ajusta. No se usa `styles.css` (toda la librería).
- **Letra.** Fluxus no admite `var()` en `font.sans`: `--fx-font-sans` apunta a `--font-sans`
  (Atkinson) en `globals.css`.
- **Alturas.** `--fx-control-h-md` y `--fx-button-h` siguen a `--density-control-height`
  (`globals.css`), en `<html>` y en cada clase de densidad: 44 px por defecto, 36 en
  `density-compact`, 48 en `density-comfortable`. `size="sm"` de Fluxus no se usa: baja de 44.

## Prohibido

Hex literales en componentes; `px` para texto; grises inventados; color como único
portador de estado; sombras a mano; emojis en UI; `brand.yellow` como texto, icono o estado.
