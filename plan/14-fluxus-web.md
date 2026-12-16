# 14 — Fluxus en la web y la marca ALBA en el producto

**Estado (6/12): fases 0 a 6 hechas y criterio de salida cumplido (abajo, «Cierre»).**
Queda el pedido 11 a Fluxus (`Swap` del rótulo de `Button`). Decisión de partida:
`PRODUCT_DECISIONS.md`, «Fluxus también en la web, con la marca ALBA» (2/12). Lo marcado
**PROPUESTA** lo decide Jhonny antes de la fase que lo necesita.

## Objetivo

Que la web use Fluxus (`@fluxus-ui/ui`) todo lo posible y que web y app se vean como un solo
producto con la marca ALBA aprobada el 5/10 (`docs/brand/alba-brand-board.png`).

## Lo que hay hoy (evidencia, leída el 2/12)

**La web.** Next 15.5.28, React 18.3, Tailwind 3.4 y nueve paquetes de Radix
(`apps/web/package.json:32-40`, `:59`, `:63`, `:108`), `motion` (`:58`) y `lucide-react`
(`:57`: 104 iconos distintos en 112 ficheros). 55 carpetas de componentes propios en
`apps/web/components`; 224 pantallas y piezas en `app` y `features`, con unas 2.680
apariciones de `className`. Los tokens salen de `packages/design-tokens` como plugin de Tailwind
(`apps/web/tailwind.config.ts:13`).

**La app.** `@fluxus-ui/native` 0.4.0 e `@fluxus-ui/icons` 0.4.0 (`apps/mobile/package.json:16-17`),
con el tema `apps/mobile/theme/alba.tokens.json`, que copia los valores de
`packages/design-tokens` (`reference/03-ui/tokens.md`, «Tema nativo»).

**Fluxus web.** En npm: `@fluxus-ui/ui` 0.18.0, `core` y `react` 0.13.0, `icons` 0.2.0 a 0.4.0.
Trae armazón y layout (`AppShell`, `Grid`, `Stack`, `Cluster`, `Split`, `ListDetail`,
`ThreePanel`), navegación (`NavRail`, `TopBar`, `BottomBar`, `NavItem`, `Tabs`, `Breadcrumbs`),
acciones (`Button`, `IconButton`, `ConfirmButton`, `Segmented`), formularios (`Field`, `Input`,
`Textarea`, `Select`, `Combobox`, `Checkbox`, `RadioGroup`, `Switch`, `Slider`, `DatePicker`,
`FileDrop`), superposiciones (`Dialog`, `Menu`, `Tooltip`, `Toast`, `Disclosure`) y contenido
(`Card`, `LinkCard`, `Badge`, `Tag`, `Message`, `EmptyState`, `Stat`, `Steps`, `Avatar`,
`DescriptionList`, `DataList`, `DataTable`, `Progress`, `Spinner`)
(`fluxus/packages/ui/src/react/index.ts:3-63`, `src/markup.tsx:25-384`).

**La marca.** El producto sigue con la paleta de Colombia Estudia: acento `#0047BA`, amarillo
`#F5C400`, rojo `#D72638` (`packages/design-tokens/src/values/light.ts:48`, `:113`, `:117`). La
de ALBA (navy `#0D2B5B`, azul `#2563EB`, azul claro `#60A5FA`, amarillo `#FBBF24`) solo está en la
portada; pasarla al producto quedó pendiente (`docs/brand/README.md`, «Pendiente»). El tablero
pide Lexend; el producto usa Atkinson Hyperlegible Next por los dígitos tabulares
(`apps/web/app/fonts/sans.ts:4-12`), también en la app (`apps/mobile/app/_layout.tsx:28-30`).

## Lo que se probó en la nube (2/12)

| Prueba                                                                         | Resultado                                                                                                                                                                                            |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instalar `@fluxus-ui/ui@0.18.0` con `@fluxus-ui/icons@0.4.0`                   | **Falla** (`ERESOLVE`): `ui` pide `icons ^0.2.0` y la app usa 0.4.0                                                                                                                                  |
| Generar el tema web desde `alba.tokens.json` (`validateTheme`, `themeToCss`)   | Válido; un aviso (`accent.11` fuera de sRGB en oscuro). Delta 3,8 kB (1,04 kB gzip); `tokens.css` con ALBA, 17,5 kB (3,07 kB gzip)                                                                   |
| Renderizar en servidor con React 18.3.1 trece componentes                      | Sin errores. `Stack` con `gap` y `Progress` escriben un atributo `style`                                                                                                                             |
| CSP de ALBA (`style-src 'self' 'nonce-…'`) en Chromium                         | Bloquea el atributo `style` que llega en el HTML y un `<style>` insertado sin `nonce`; deja `el.style.cssText`. Con `style-src-attr 'unsafe-inline'` pasa el atributo y el `<style>` sigue bloqueado |
| `@tailwind base` dentro de `@layer alba.base { … }`, con el Tailwind de la web | El reset queda dentro de la capa (líneas 3 a 756 de la salida)                                                                                                                                       |

## Lo que hay que resolver antes de escribir pantallas

1. **CSP.** La de ALBA no admite estilos en línea (`apps/web/middleware.ts:40`). Fluxus inserta
   dos `<style>` sin `nonce` (`fluxus/packages/core/src/cells.ts:373`, `toplayer.ts:17`) y
   algunos componentes escriben `style` en el HTML del servidor. social-studio no lo vio porque
   su CSP lleva `'unsafe-inline'` (`fluxus/SPEC.md`, §14.18). **La CSP de ALBA no se abre**
   (Jhonny, 2/12): Fluxus se adapta. Cómo, en «CSP: Fluxus sin estilos en línea», abajo.
2. **El reset de Tailwind gana a Fluxus.** El CSS de Fluxus va en capas `fx.*` y lo que no tiene
   capa gana siempre. `@tailwind base` (`apps/web/app/globals.css:1`) pone
   `button { background-color: transparent }` sin capa, y el botón de Fluxus se quedaría sin
   fondo. Solución probada: el reset y las reglas de elemento de `globals.css` van en una capa
   `alba.base` declarada antes que las de Fluxus. Es la misma regla que encontró social-studio
   (§14.18).
3. **Navegadores.** `tokens.css` usa `light-dark()` en 44 sitios; el CSS de Fluxus usa además
   `:has()`, `@container`, `color-mix()` y la Popover API. Fluxus solo está probado en Chromium
   (`fluxus/SPEC.md:881`, `:1030`, `:1325`). De memoria, sin reverificar: `light-dark()` pide
   Chrome 123, Safari 17.5 o Firefox 120. Un teléfono por debajo se queda sin colores. Hay que
   medir qué navegadores usan los estudiantes y, si hace falta, que el generador de Fluxus emita
   los modos sin `light-dark()`: ALBA ya elige el modo en el servidor con la cookie `ce-theme`.
4. **Versiones.** Hace falta un `@fluxus-ui/ui` que pida `icons ^0.4.0`, para que web y app
   compartan iconos.
5. **Movimiento reducido elegido en la plataforma.** Fluxus solo mira la consulta de medios
   (`fluxus/packages/core/src/tokens.ts:71`); ALBA también lo activa con la cookie `ce-motion`
   y `data-motion="reduced"` (`reference/03-ui/tokens.md`, «Motion»). Fluxus tiene que
   respetarlo.
6. **Textos.** Los nombres por defecto están en inglés («Skip to content», «Notifications»,
   «Close»). Cada uno se pasa en español desde `messages/es-CO.json`.

## CSP: el riesgo medido de abrirla (2/12, descartado)

Prueba en Chromium con la CSP de ALBA y una página con HTML inyectado (sin scripts): una capa
que tapa la pantalla, una imagen de fondo hacia otro servidor, otra hacia el propio sitio, un
`<style>` con un selector que lee el valor de un campo y una hoja externa.

| Qué logra el HTML inyectado              | Hoy | Con `style-src-attr 'unsafe-inline'` | Con `style-src 'unsafe-inline'` |
| ---------------------------------------- | --- | ------------------------------------ | ------------------------------- |
| Tapar la pantalla con una capa falsa     | No  | **Sí**                               | Sí                              |
| Leer valores de la página con selectores | No  | No                                   | **Sí**                          |
| Pedir una URL de otro servidor           | No  | No                                   | No                              |
| Pedir una URL del propio sitio (GET)     | No  | **Sí**                               | Sí                              |

- Lo que se abre con la propuesta es **disfrazar la página**, y solo si antes existe una inyección
  de HTML. No se abren los scripts ni la lectura de datos con selectores, que es el ataque serio
  con CSS: los `<style>` siguen pidiendo `nonce`.
- El contenido de autores no puede traer `style`: el Markdown no admite HTML crudo y el esquema
  de saneado lo excluye a propósito (`packages/types/src/render.ts:12`, `:387`). La CSP es la
  tercera barrera, no la primera.
- Un GET al propio sitio solo importa si alguna ruta GET cambia algo. Las dos que reutilizan
  `POST` como `GET` son los cron y piden `CRON_SECRET` (`apps/web/app/api/jobs/daily/route.ts:23`,
  `waiting-chats/route.ts:42`). Las demás rutas GET no se revisaron una por una.
- **La alternativa sin tocar la CSP** es que Fluxus no escriba `style` en el HTML del servidor.
  Son diez sitios que escriben un valor propio (los demás solo pasan el `style` que reciban): `Stack`, `Cluster` y `Split` con `gap` (`ui/src/markup.tsx:21`), `Progress`
  (`ui/src/react/atoms.tsx:125`), `Slider` (`forms.tsx:507`), `AppShell` y `Grid`
  (`shell.tsx:55`, `:99`), el layout de células (`react/src/cells-base.tsx:413`, `:420`), los
  huesos del esqueleto (`react/src/markup.tsx:120`, `:129`) y un `display` fijo
  (`react/src/components.tsx:146`). Los valores que cambian (avance, tamaños) tendrían que
  llegar por otra vía y pintarse tras la hidratación.
- Aparte, y ya existente: `img-src` admite `https://*.supabase.co` (`middleware.ts:41`), es
  decir, cualquier proyecto de Supabase. Se puede cerrar al proyecto propio.

## CSP: Fluxus sin estilos en línea (PROPUESTA de mecanismo, 2/12)

Regla nueva de Fluxus: **ni `style` en el HTML ni `<style>` insertado.** Cada valor llega por una
de tres vías, las tres probadas en Chromium con la CSP de ALBA sin una sola violación:

| Qué valor                                | Vía                                                      | Dónde aplica                                                                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fijo                                     | El CSS del paquete                                       | Las dos reglas que hoy inserta el core, el `display` de `components.tsx:146`, la base de los huesos del esqueleto                                                      |
| De una escala acotada                    | Un atributo y una tabla de reglas que emite el generador | `Progress` y `Slider` (`data-fx-value` de 0 a 100: 101 reglas, 0,47 kB en gzip), `gap` como paso de la escala de espacio, columnas de la rejilla, anchos de los huesos |
| Vivo: un muelle, un arrastre, una medida | `el.style` desde el cliente, como ya hace el core        | Todo el movimiento                                                                                                                                                     |

- El servidor pinta bien sin JavaScript, sirve en componentes de servidor y no hace falta pasar
  el `nonce` a Fluxus.
- Un valor suelto que elija la aplicación va en una clase suya (en ALBA, de Tailwind:
  `[--fx-stack-gap:1.5rem]`), que acaba en su propia hoja.
- Descartado: un `<style nonce>` por componente. Funciona, pero obliga a llevar el `nonce` a
  componentes de cliente y a que Fluxus garantice que nunca interpola texto de la aplicación.
- Fuera de alcance mientras ALBA no lo use: el layout por documento (`CellsLayout`,
  `react/src/cells-base.tsx:413`), cuyas áreas son texto libre.
- **Coste:** `gap` deja de aceptar cualquier longitud y el primer pintado de una barra va en
  porcentajes enteros (el muelle sigue desde ahí).
- **Cómo se vigila:** una pasada de las suites de Fluxus con `style-src 'self'`, y en ALBA la
  e2e falla si la consola registra una violación de CSP.

## Marca: lo que cambia

- **Un solo tema (PROPUESTA).** `alba.tokens.json` pasa a `packages/design-tokens` y de él salen el CSS de la
  web y `apps/mobile/theme/alba.ts`. El plugin de Tailwind deja de tener valores: sus nombres
  (`bg-surface-base`, `text-text-muted`…) apuntan a las variables `--fx-*`. La tabla de
  equivalencias ya existe (`reference/03-ui/tokens.md`, «Tema nativo»).
- **Paleta ALBA en el producto (aprobada por Jhonny el 2/12).** Acento `#2563EB` (el `#3B82F6` del tablero da 3,68:1 sobre
  blanco, `docs/brand/README.md`), navy `#0D2B5B` para cabeceras y el héroe, amarillo `#FBBF24`
  como marca y nunca como estado, fondo `#F8FAFC`. El oscuro se recalcula. El rojo deja de ser
  de marca. Cada par pasa la prueba de contraste (`packages/design-tokens/src/contrast.test.ts`)
  y el validador de Fluxus antes de entrar.
- **Tipografía (aprobada por Jhonny el 2/12).** Lexend en títulos (`display`, `heading`, `subheading`) y Atkinson en lectura,
  controles y cifras, que es donde hacen falta la legibilidad y los dígitos tabulares. Supera en
  parte la decisión del 17/9 (`PRODUCT_DECISIONS.md:271`).
- **Formas de la marca.** Las ondas del tablero ya existen (`atoms/brand-wave`, `brand-logo`);
  se quedan como piezas de ALBA sobre el tema.

## Mapa de componentes

27 de las 55 carpetas se sustituyen por un componente de Fluxus. Entre paréntesis, cuántos
ficheros las importan hoy.

| De ALBA                                                                    | A Fluxus                                                                   | Nota                                                                                                    |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `button` (94)                                                              | `Button`, `IconButton`                                                     | `as` en vez de `asChild` (63 usos); `quiet` pasa a `ghost`; el CTA amarillo, con tokens de componente   |
| `alert` (55), `callout` (1)                                                | `Message`                                                                  |                                                                                                         |
| `form-field` (40), `input`, `label` (9)                                    | `Field`, `Input`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Switch` | 64 apariciones de controles nativos (`<select>`, `<textarea>`, casillas, radios y fechas) pasan también |
| `breadcrumb` (32)                                                          | `Breadcrumbs`                                                              |                                                                                                         |
| `empty-state` (31)                                                         | `EmptyState`                                                               |                                                                                                         |
| `badge` (30)                                                               | `Badge`                                                                    | `status-badge` se queda: conoce los estados del dominio                                                 |
| `data-table` (21)                                                          | `DataTable`                                                                | Falta en Fluxus: ocultar columnas por ancho (`hideBelow`) y filas que se expanden                       |
| `stat-card` (11)                                                           | `Stat`                                                                     |                                                                                                         |
| `dialog` (10)                                                              | `Dialog`                                                                   | `logout-dialog` se queda, sobre `Dialog`                                                                |
| `sheet` (9)                                                                | —                                                                          | **Falta en Fluxus** un panel lateral                                                                    |
| `dropdown` (9), `menu` (4)                                                 | `Menu`, `Combobox`                                                         |                                                                                                         |
| `tooltip` (9), `progress-bar` (9), `toaster` (8), `card` (7)               | `Tooltip`, `Progress`, `Toast`, `Card` y `LinkCard`                        |                                                                                                         |
| `section-nav` (3), `segmented-control` (2), `filter-chips` (4)             | `Tabs`, `Segmented`, `Tag`                                                 |                                                                                                         |
| `side-nav`, `app-header`, `student-top-nav`, `student-tab-bar`, `nav-item` | `AppShell` con `NavRail`, `TopBar` y `BottomBar`                           | Equipo: `rail`. Estudiante: `top`, y `dock` en estrecho                                                 |
| `motion` (5) y la librería `motion` (11 ficheros)                          | `@fluxus-ui/react` y el core                                               |                                                                                                         |
| `lucide-react`                                                             | `@fluxus-ui/icons`                                                         | Los que no existan entran por el registro de `Icon`                                                     |

**Se quedan en ALBA**, recompuestos con piezas de Fluxus: `templates/page` (57) y `auth-shell`,
`attempt-player`, `conversational-form`, `escenas`, `charts`, `visor-imagen`, `rating-scale`,
`password-input`, `cover-image`, `brand-logo`, `brand-wave`, `connectivity-banner`,
`notification-list`, `notification-menu`, `page-help`, `sticky-action-bar`, `task-mode`,
`status-badge`, `request-status`, `row-selection`, `space-switcher`, `theme-toggle`,
`copy-link-button`, `primary-action-tracker`, `rail`.

**Tailwind se queda** para componer pantallas (márgenes, rejillas, anchos), leyendo las variables
de Fluxus. Quitarlo sería reescribir las 224 piezas sin ganar nada visible. **Radix y `motion`
se van** al terminar.

## Fases

Cada fase termina con `tsc`, pruebas, ESLint, depcruise, knip y axe en la e2e que toca, y con
`reference/03-ui/` al día. Primero el área del equipo; el área de estudiantes, cuando Fluxus
pase en Safari y Firefox.

| Fase | Qué                                                                                                                                                            | Hecha cuando                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 0    | Lo que Fluxus tiene que ganar (abajo), CSP y medición de navegadores                                                                                           | Hay un `@fluxus-ui/ui` que instala con `icons 0.4`, pasa la CSP de ALBA y respeta `data-motion`       |
| 1    | Tema único con la paleta ALBA y Lexend en títulos (hecha el 2/12, abajo)                                                                                       | Web y app pintan desde el mismo fichero; 0 fallos de contraste; ninguna pantalla cambia de estructura |
| 2    | Capas en `globals.css`, el plugin apunta a `--fx-*` y piezas sin estado: `Button`, `Badge`, `Card`, `Message`, `EmptyState`, `Breadcrumbs`, `Stat`, `Progress` | Las carpetas de ALBA correspondientes ya no existen                                                   |
| 3    | Formularios                                                                                                                                                    | Ningún `<input>`, `<select>` ni `<textarea>` suelto fuera de Fluxus                                   |
| 4    | `Dialog`, `Menu`, `Tooltip`, `Toast`                                                                                                                           | Radix sale de `package.json`                                                                          |
| 5    | Armazón y navegación: equipo y después estudiante                                                                                                              | `side-nav` y las barras de ALBA ya no existen                                                         |
| 6    | `DataTable`, `Tabs`, `Segmented`, `DatePicker`, `FileDrop`, iconos, movimiento                                                                                 | `motion` y `lucide-react` salen de `package.json`                                                     |

## Fase 1: hecha (2/12)

- **Un solo origen.** Los valores siguen en `packages/design-tokens/src/values/{light,dark}.ts`
  (con su prueba de contraste); `apps/mobile/theme/alba.tokens.json` y `alba.ts` se generan de
  ahí con `pnpm --filter @colombia-estudia/scripts theme:native` (`packages/scripts/theme/native.ts`,
  `--check` para comprobar). Cambia lo propuesto en «Marca»: el JSON no se muda al paquete.
- **Paleta.** Valores en `reference/03-ui/tokens.md`, «Marca ALBA (2/12)». Sin `brand.red`; no
  quedaba ningún uso en la web.
- **Lexend en títulos.** `--font-heading` en `.type-display`, `.type-heading` y
  `.type-subheading` (`packages/design-tokens/src/tailwind-plugin.ts`); la variable
  `--font-site` sale de `apps/web/app/fonts/site.ts` (la misma Lexend de la portada desde el
  19/9, `next/font/google`), ahora también en `<html>` (`apps/web/app/layout.tsx`). No se
  autoaloja: serían dos copias de la misma fuente en la portada.
- **Pasa a la fase 2:** la capa `alba.base` en `globals.css` y que el plugin apunte a `--fx-*`
  (hecha la capa, descartado el puente: «Fase 2a»).

## Fase 6: tablas, pestañas, fechas, archivos, iconos y movimiento (en curso, 5/12)

**Revisado contra Fluxus 0.22 (5/12, leyendo `dist/*.d.ts` y `css/`):**

- `section-nav` (3 pantallas) son enlaces con la página actual marcada: es el `Segmented` de Fluxus,
  no `Tabs` (que son pestañas ARIA con paneles). En el teléfono, el de ALBA cambia a un `<select>`
  suelto (se escapó en la fase 3); el de Fluxus se parte en líneas (`flex-wrap`, `segmented.css`).
- `segmented-control` (2 pantallas: cartera y editor de temas) son botones con `aria-pressed`: el
  `Segmented` de Fluxus solo hace enlaces, así que no tiene equivalente.
- `filter-chips` (4 pantallas) son enlaces que quitan un filtro: el `Tag` de Fluxus sirve, pero solo
  `button.fx-tag` tiene hover y foco (`tag.css`), y mide unos 24 px de alto.
- `data-table` (21 ficheros, también estudiante, familia y aliado): el `DataTable` de Fluxus trae
  `hideBelow`, filas que se abren (`expand`), región con foco y `caption`, pero no expansión controlada
  por el padre (Talleres cierra la fila al guardar, `subjects-manager.tsx:44`), filas compactas (9
  usos), columnas estrechas (36), alineación vertical (9) ni nombre de una cabecera que no es texto
  (5). Y `hideBelow` mide el contenedor en rem (24…64), no la ventana (`sm`/`md`/`lg` hoy).
- Fechas: 15 `type="date"` → `DatePicker` (día o semana); los 2 `datetime-local` de sesiones en vivo
  no tienen equivalente. Archivos: 5 `type="file"` → `FileDrop`.
- Iconos: ALBA usa **124** iconos de lucide en 107 ficheros (no 103: el primer recuento no veía las
  importaciones de varias líneas); `@fluxus-ui/icons` 0.5 tiene 53, en rejilla de 16. Tienen
  equivalente 52; faltan 72 (lista en el pedido).
- `motion`: 11 ficheros, 7 del área pública (`features/marketing`), que espera al iPhone.

**Decisiones de Jhonny (5/12):** `Segmented` de Fluxus para `section-nav` ya, con pedido de forma
estrecha; `segmented-control` se queda en ALBA con pedido de una variante con botones; `DataTable`
espera al pedido; iconos y movimiento al final de la fase, con el inventario como pedido.

**Hecho (5/12):** `molecules/section-nav` sobre `Segmented` (misma API; el cálculo de la actual
sigue en ALBA; la marca, blanca y con sombra, `bg-surface-base` + `elevation-resting`, porque la de
Fluxus, `--fx-surface-hover`, no se distingue del lienzo gris); sale su `<select>` del teléfono.
`molecules/filter-chips` sobre `Tag` (`tone="accent"`, `min-h-touch` y hover de ALBA hasta el
pedido 4). `segmented.css` y `tag.css` en `globals.css`.

**Pedido para el chat de Fluxus (fase 6):**

1. `Segmented` en estrecho: cuando los enlaces no caben en una línea, que no se parta (desplazamiento
   horizontal con la marca visible, o un `<select>` con la misma lista). Ocho secciones en una
   cohorte se parten hoy en tres líneas a 390 px.
2. `Segmented` con botones: `value`, `onChange`, opciones `{ value, label, icon? }`, para cambiar
   cómo se ve algo sin URL (vista de la cartera, del editor de temas). ALBA usa `role="group"` con
   `aria-pressed` para que el tabulador recorra todas; si Fluxus prefiere radios, que lo diga.
3. `DataTable`: expansión controlada (`expanded`, `onExpandedChange`); densidad compacta; columna
   estrecha (ancho mínimo, sin partir); cifras tabulares sin alinear a la derecha; alineación vertical
   (`top` / `middle`); nombre de cabecera para el lector cuando `header` no es texto (la casilla de
   seleccionar todo); `expandLabel` que reciba si está abierta.
4. `Tag` como enlace: hover y foco también en `a.fx-tag`, y un objetivo de 44 px.
5. Iconos que faltan (veces que se importan): Accessibility, Activity, AlertTriangle, BarChart3,
   BellOff, Bold, Building2, CalendarClock (5), ChartColumn (4), ChevronsUpDown (2), Circle,
   CircleDashed (2), CircleX, ClipboardList (2), ClipboardPlus, Code (3), Compass (2), DoorOpen,
   EyeOff (2), FilePen, FilePlus, FileQuestionMark, FileUp (3), FileX, Flag (2), FolderOpen,
   GraduationCap (2), Handshake, Headphones, HeartHandshake, History (3), Home/House (2), Italic (2),
   Languages, Laptop, Lightbulb, Link2 (2), List, ListChecks (2), Loader2, LockKeyhole, LockOpen (4),
   Mail (3), MailWarning, MapPin, MessageSquareText, Minus, Monitor (2), Moon (2), MoreHorizontal
   (3), MousePointerClick, Music, Pin, PinOff, Printer, Quote, Reply, Route (2), Scan, ShieldAlert,
   Sigma, Strikethrough, Sun (3), Target (3), TrendingUp (4), TriangleAlert (4), UserRound,
   UsersRound (3), Video (5), Wallet (5), XCircle.

**Fluxus 0.23 e icons 0.6 (5/12):** traen los cinco puntos del pedido. `Segmented` en una línea
con desplazamiento (sin partir) y con `options` (botones, `aria-pressed`); `DataTable` con
`expanded`/`onExpandedChange`, `density`, `narrow`, `valign`, `headerLabel` y `expandLabel(row, open)`;
`a.fx-tag` con hover, foco y objetivo de 44 px; 113 iconos (los que faltaban, algunos como estado:
`bell`/`eye`/`pin` `off`, `lock`/`folder` `open`). **`@fluxus-ui/icons@0.6.0` está mal publicado:**
su `package.json:59` dice `"@fluxus-ui/core": "workspace:^"` (publicado sin que pnpm cambie el
protocolo; la 0.5.0 decía `^0.14.0`), así que no instala fuera del repo de Fluxus. Hace falta una
0.6.1 publicada con `pnpm publish`. `ui@0.23.0` sí instala (pide `icons >=0.5.0`).

**Hecho sobre 0.23 (5/12):** `molecules/segmented-control` sobre `Segmented` con `options` (carril
hundido y marca blanca de ALBA, para que se vea dentro de una tarjeta blanca); `filter-chips` sin el
alto y el hover propios; `molecules/data-table` sobre el `DataTable` de Fluxus con la API de ALBA
(las 21 pantallas no cambian): `cell(row)` → `cells`, `compactRows` → `density`, `align` → `valign`,
`expandable` → `expand`/`expanded`/`onExpandedChange` (ALBA sigue avisando de la fila que cambia),
`numeric` → `type-data`, `plain` → sin borde ni fondo, y con tarjeta `elevation-resting`. Dos
diferencias a propósito: las celdas parten línea (Fluxus no: `white-space: nowrap`) salvo las
estrechas, y `hideBelow` mide la tabla: `sm` 24rem, `md` 32rem, `lg` 48rem (a 768 px sin columna
lateral se ven las `md` y no las `lg`, como antes; a 1024 px con la columna lateral, la tabla mide
unos 42rem y las `lg` se ocultan, antes no). Las cabeceras son las de Fluxus (sin mayúsculas).

**Fechas y archivos, revisados contra 0.23 (5/12):** los 14 `type="date"` del equipo ya son el
`Input` de Fluxus (fase 3); el `DatePicker` es un botón con calendario sin escribir ni borrar
(`attachDatePicker` no tiene `clear`, `core/dist/base.d.ts:451`), y 6 de esos campos son
opcionales. `FileDrop` es una zona de 80 px (`file-drop.css`) que guarda lo elegido en su estado y no
reenvía `ref`. **Decisiones de Jhonny:** las fechas siguen nativas hasta que el `DatePicker` se pueda
escribir y borrar (pedido 6); `FileDrop` en importar CSV y en la portada de un programa; el botón
«Subir imagen» de un bloque del editor se queda (vive en la barra del bloque).

**Hecho (5/12):** `importar/import-wizard.tsx` y `programas/cover-image-field.tsx` sobre `FileDrop`
(rótulo y ayuda dentro de la zona, «No se admite:» en `es-CO.json`; se vacía remontándolo con `key`);
el nombre elegido se sigue anunciando en un `aria-live` `sr-only` en el importador. `FileDrop`
deshabilitado sin opacidad, como los campos (`globals.css`). `file-drop.css` en `globals.css`.

**Pedido para el chat de Fluxus (fase 6, segundo):**

6. `DatePicker` que se pueda borrar (un botón o `Supr` que deje el valor vacío y llame a `onChange`
   con `''`, para los campos opcionales) y en el que se pueda escribir la fecha.
7. `FileDrop` que se pueda vaciar desde fuera (hoy ALBA lo remonta con `key` tras importar o subir)
   y con `ref` al `<input>`.
8. `@fluxus-ui/icons@0.6.1` publicado con `pnpm publish` (la 0.6.0 dice `workspace:^`).

**Fluxus 0.24, core 0.14.3 e icons 0.6.1 (5/12):** traen los pedidos 6 a 8 (`DatePicker` con
`clearable` y `editable`; `FileDrop` controlado con `files` y `ref` al `<input>`; los iconos ya
instalan). La 0.24 necesita core 0.14.3 (`formatDate`).

**Hecho sobre 0.24 (5/12):** `FormDate` en `atoms/form-field` sobre el `DatePicker` (`editable`, en
`es-CO`: se escribe `dd/mm/aaaa` o `YYYY-MM-DD`, o se elige en el calendario; el valor va en un
`<input type="hidden">` con su `name`; con botón de borrar si el campo no es obligatorio; vaciar el
texto también vacía). Las 14 fechas del equipo pasan a `FormDate` (cartera 4, cohortes 3, matrícula
1, acceso a componentes 2, precios 2, informe de inclusión 2); la de nacimiento del registro público
espera al iPhone, y los dos `datetime-local` de sesiones en vivo siguen nativos. `import-wizard` y
`cover-image-field` llevan `FileDrop` controlado (`files`) en vez de remontarlo con `key`.
`datepicker.css` en `globals.css`.

**Iconos (6/12):** `components/atoms/icon` es un fichero por icono con el nombre que tenía en lucide
(`Bell`, `ChevronRight`, `TriangleAlert`…), así que cambiar de librería es cambiar la ruta del
import. Cada uno es el icono de Fluxus quieto (`partsMarkup` de `@fluxus-ui/icons`), sin su motor: un
componente de servidor no manda JavaScript por un icono, y el estado va fijado (sin él, Fluxus lo
toma del `aria-expanded`/`aria-pressed` del botón y lo anima, y ALBA ya cambia de icono a mano).
`ChevronLeft`/`ChevronRight` giran el chevrón con `rotate` (`.alba-i-left`/`.alba-i-right`,
`globals.css`). Variantes como estado: `BellOff`, `EyeOff`, `PinOff`, `WifiOff` (`off`), `LockOpen`,
`FolderOpen` (`open`). Sin equivalente exacto: `CircleCheck`/`CheckCircle` → `tick` (sin círculo),
`Library` (Talleres) → `folder` (`stack` ya es Programas), `Accessibility` → la figura de Fluxus.
Pasan 49 ficheros del equipo y compartidos; el área del estudiante, la pública y la familia, y sus
componentes propios (`student-top-nav`, `attempt-player`, `visor-imagen`, `password-input`…)
siguen con lucide hasta el iPhone, así que `lucide-react` se queda en `package.json`.

**Peso medido (build de producción, 211 rutas):** 163 igual, el resto +2 a +12 kB de primera carga
(la mayoría +2 a +4; Opiniones +12, Mensajes y Avance +9). `@fluxus-ui/icons` es un solo módulo y
webpack junta en un trozo compartido los 69 iconos que usa la app (≈7 kB gz); lucide va icono a
icono. Un fichero por icono en ALBA y `sideEffects: false` en su carpeta bajan el adaptador, no ese
trozo. **Decisión de Jhonny (6/12):** pasar ya, con pedido.

**Pedido para el chat de Fluxus (fase 6, tercero):**

9. `@fluxus-ui/icons` con un módulo por icono (`@fluxus-ui/icons/bell`…, o un barril que reexporte
   ficheros sueltos con `sideEffects: false`), para que cada página lleve solo sus iconos.
10. Un `circleCheck` (check dentro de un círculo) para los estados de «hecho».

**Movimiento (6/12):** del equipo solo usaba `motion` `mensajes/thread-motion.tsx` (las burbujas
nuevas del chat): pasa a `staggerIn` de `@fluxus-ui/core` (desde abajo y algo más pequeña; con
movimiento reducido, solo fundido) y el origen del giro va en clase (`origin-bottom-left/right`) en
vez del `style` en línea que ponía `motion`. El resto de `motion` (`atoms/motion`, `lib/motion`,
`conversational-form`, `features/marketing`) es del estudiante y lo público: espera al iPhone.
`organisms/app-header`, retirado el 18/9 y sin uso, se borra.

**Botones con icono (6/12, visto en el iPhone):** desde el 3/12 (`Button` sobre Fluxus) el icono de
un `Button` de ALBA se iba a otra línea («Entrar» con la flecha debajo, el sobre encima de «Recibir
un enlace de acceso»): el rótulo es un `Swap` cuyo motor deja su contenido `inline-block`, y el `svg`
es `block` por el reset de Tailwind. No es de Safari: pasa igual en Chromium. Arreglo en
`globals.css` (`.alba-button .fx-button__label > [data-fx-current]` en `inline-flex` con el hueco de
Fluxus). **Pedido 11:** que el contenido del `Swap` del rótulo de `Button` vaya en fila con su hueco,
como `.fx-button__label`, para que un icono dentro del texto no necesite `icon`/`iconEnd`.

**icons 0.7 (6/12):** trae los pedidos 9 y 10: un módulo por icono (`@fluxus-ui/icons/<nombre>`,
`package.json` `exports` `"./*"`, `sideEffects: false`) y `circleCheck`. Cada fichero de
`atoms/icon` importa ya su icono por ruta, y `CircleCheck`/`CheckCircle` pasan a `circleCheck`.
Medido (build de producción contra el de antes de los iconos, 211 rutas): 174 igual, 26 −1 kB,
`/mensajes/[conversationId]` −46 kB (sale `motion` de `thread-motion`), 6 +1 kB y 3 +6 kB
(`/mensajes`, Opiniones, Avance). `ui` sigue en 0.24.0: el pedido 11 (`Swap` del rótulo de
`Button`) no está publicado; el arreglo de `globals.css` se queda.

**iPhone (6/12):** Jhonny probó en su iPhone («el resto se ve bien en mobile») tras arreglar el
rechazo de origen, los botones con icono, «Inicio» siempre encendido y el color del botón al cerrar
sesión. Con eso se abre el área del estudiante, la pública y la familia.

**Iconos en todas las áreas (6/12):** los 57 ficheros que quedaban con lucide (estudiante, público,
familia, `features/marketing` y sus componentes) importan de `components/atoms/icon`; ya nada
importa `lucide-react`. `make.tsx` une las clases sin `cn`: con `cn` cada página que pintaba un
icono en un componente de cliente cargaba `tailwind-merge` (+6 kB en `/mensajes`, Opiniones, Avance
y diez páginas públicas). Medido contra el build con lucide (211 rutas): 154 igual, 51 −1 kB, 5 −2
kB, la conversación −46 kB; ninguna sube.

**Visor de imágenes (6/12):** `organisms/visor-imagen` pasa de Radix a un `<dialog>` nativo con
`attachDialog(null, …)` de `@fluxus-ui/core/base`. `useDialog` no sirve: solo se engancha si hay
`triggerRef`, y aquí los botones los crea el visor sobre el HTML del contenido. Sin disparador,
Fluxus crece desde lo enfocado y le devuelve el foco, así que el clic enfoca el botón de la imagen
(Safari no lo hace). El contenido se va con el evento `close` (al terminar de encogerse). Fuera de
`globals.css` `.dialog-overlay` y `dialog-fade-*`, que solo usaba el visor. Primera carga: el tema
del estudiante y el editor de temas, −13 kB cada uno. Jhonny quitó `@radix-ui/react-dialog`: el
`package.json` de web ya no tiene Radix (en el lockfile solo queda el que trae `expo-router` en mobile).

**Casillas y opciones sueltas del estudiante (6/12):** las 4 casillas nativas (preferencias de
lectura, «solo texto» de la transcripción, «Quiero pagar en línea», aceptar la política en la
invitación) pasan al `Checkbox` de Fluxus. En el héroe (`tone="on-accent"`) la casilla lleva texto
blanco, relleno blanco y marca azul (`--fx-accent` y `--fx-text-on-accent` en la etiqueta). Los
grupos de pastillas de las preferencias de lectura pasan a `SegmentedControl`, con el nombre
encima: la lista de Fluxus no parte línea y a 360 px «Movimiento» se salía de la hoja; con
`max-w-full` y `whitespace-normal` en las opciones, las largas parten en dos líneas.

**Fecha de nacimiento del registro (6/12, decisión de Jhonny: nativo + pedido):** sigue el
`<input type="date">` nativo. El calendario de Fluxus solo cambia de mes (`labels.previous/next`,
`@fluxus-ui/core/dist/base.d.ts:451-470`): para una fecha de hace 15 años son unos 180 clics, y
con `FormDate` se pierden la rueda del iPhone y `autocomplete="bday"`. Pedido 12 a Fluxus: saltar
a un mes y a un año desde la cabecera del calendario y pasar `autoComplete` al campo de `editable`.

**Fluxus ui 0.25, core 0.14.4 y react 0.14.1 (6/12):** traen el pedido 12. Con ellos:

- La fecha de nacimiento del registro pasa a `FormDate`: se escribe (dd/mm/aaaa) o se elige, y el
  título del calendario abre los meses y desde ellos los años; `autoComplete="bday"` llega al
  campo. Abre en el mes de hace `MIN_STUDENT_AGE` años (`startAt`), entre hoy y 120 años atrás; una
  fecha fuera de eso no se acepta. `FormDate` pasa `startAt` y `autoComplete`, y nombra en español
  los botones nuevos del calendario.
- El visor de imágenes vuelve a `useDialog` (sin disparador) de `@fluxus-ui/react/base`.
- `SegmentedControl` acepta `wrap` (las opciones se reparten el ancho y parten línea); con él ocupa
  todo el ancho, porque en un bloque que se encoge cada palabra partía letra a letra. Las
  preferencias de lectura lo usan y sale el `whitespace-normal` a mano.
- El pedido 11 (`Swap` del rótulo de `Button`) no viene en 0.25: el arreglo de `globals.css` se
  queda.

**Sin la librería `motion` (6/12):** ya nada la importa.

- `ConversationalForm` (registro): `AnimatePresence`/`layout` pasan a WAAPI con los mismos tokens.
  Lo que sale es el último pintado (como hacía `AnimatePresence`); al editar un paso anterior las
  píldoras posteriores salen con la pregunta. Se pierde `layout`, que no movía nada: lo nuevo se
  añade al final del historial.
- `CountUp`: `clock` de `@fluxus-ui/core` con una salida suave cerca de `--easing-enter`.
- `useMotionReduced`: `matchMedia` en vez de `useReducedMotion`.
- Portada (`features/marketing/motion/animate.ts`): `play` (WAAPI con los fotogramas de
  `keyframes.ts`), `whenVisible` (`IntersectionObserver`) y `onScrollProgress` (parallax y línea del
  proceso, en un `requestAnimationFrame` por scroll: ya no van por el compositor). `faq-item` anima
  el alto con `el.animate`.
- Primera carga contra el build anterior: `/` −29 kB, `/registro` −48 kB, `/aprender` −26 kB, el tema
  −26 kB, la encuesta del módulo −48 kB; ninguna sube. Jhonny quitó `motion` de `package.json` y
  el lockfile ya no la trae.

**Barras del estudiante (6/12, decisión de Jhonny: `TopBar` + `BottomBar`, sin `AppShell`):** el
`AppShell` con `shell="top"` corta a 48rem de contenedor (`@fluxus-ui/ui/css/layout.css`, `@container
fx-shell (max-width: 48rem)`) y en estrecho quita marca, campana y menú de la barra; ALBA corta en
`lg`, oculta las dos barras en modo tarea y la familia conserva su fila. `StudentTopNav`: las
pestañas son `TopBar` (marca y cuenta siguen fuera del `<nav>`); `StudentTabBar`: `BottomBar` con
icono sobre la etiqueta. Cambio visible: el destino actual abajo ya no es texto azul, es la marca de
Fluxus (fondo y texto oscuro), igual que arriba y que en el staff. Peso: ninguna ruta cambia.

**Campos sueltos del estudiante (6/12):** los 5 `<textarea>` (pedir certificado, reportar un
problema, respuestas y texto de la entrega) y la respuesta corta del examen (`AttemptPlayer`) pasan
a `FormField` + `FormTextarea`, al `Textarea` de Fluxus (las de la entrega, cuya etiqueta lleva el
número de la pregunta) y a `atoms/input`. Siguen nativos, a propósito: los `hidden` del registro
(para el gestor de contraseñas), el archivo de la entrega (varias fotos que se juntan en un PDF;
`FileDrop` queda para cuando se toque ese flujo).

**Opciones del examen (6/12, Jhonny: «pásalas»):** `AttemptPlayer` usa `RadioGroup` (única y
verdadero/falso) y `Checkbox` (múltiple) de Fluxus, con el HTML saneado de cada opción como etiqueta.
La tarjeta de cada opción es de ALBA (`.alba-options` en `globals.css`): borde, alto táctil, la
elegida con borde de acento. En la revisión (el `fieldset` deshabilitado) el texto no se apaga y la
casilla marcada se ve marcada. Las flechas cambian la elección en las únicas, como el radio nativo.

## Fase 5: armazón y navegación (5/12, equipo hecho)

**Probado (5/12, 0.21):** `AppShell` + `NavRail` no emiten estilos en línea (build de producción,
sin violaciones de CSP). Pero en estrecho (`@container fx-shell (max-width: 48rem)`,
`css/layout.css:127`, `css/nav.css:166`) la navegación pasa a una barra inferior y esconde `start`
y `end` (`--fx-nav-extras: none`): el conmutador de espacios, los avisos, el tema y la cuenta. El
equipo tiene 13 destinos, que no caben abajo. `Nav` no tiene grupos con título (HOY, OPERACIÓN…,
`lib/nav/staff-nav.ts`). Las consultas de contenedor piden Safari 16.

**Decisión de Jhonny (5/12):** el cajón del teléfono de `SideNav` pasa al `Sheet` de Fluxus
(`side="start"`, en un portal a `body`) y sale Radix de `SideNav`; la columna de escritorio sigue
siendo de ALBA. Pedido a Fluxus: grupos con título en `Nav` y, en estrecho, un cajón con botón de
menú en vez de barra inferior.

**Hecho (5/12):** `organisms/side-nav` con el `Sheet` de Fluxus; fuera las animaciones `.drawer-*`
de `globals.css`. Las pruebas del cajón disparan `cancel` en vez de la tecla Escape (jsdom no la
implementa en `<dialog>`) y esperan al cierre animado. `@radix-ui/react-visually-hidden` queda sin
uso; `@radix-ui/react-dialog` solo lo usa el visor de imágenes.

**Fluxus 0.22 (5/12):** trae lo pedido (`NavGroup`, `end` en `NavItem`, `AppShell narrow="drawer"`
con `menuLabel`, `closeLabel` y `bar`). `SideNav` pasa entero al `AppShell` de Fluxus: `Nav` con
`NavGroup` por sección, el conteo en `end` (y en `sr-only` para el lector), la marca y el pie
(tema, persona, cerrar sesión) en `start`/`end`, y el `main` (`id="contenido"`) lo pone el armazón
sin la columna de 72rem ni los márgenes de Fluxus (`block`, sin padding: cada página trae su marco,
`templates/page`, y `max-w-site` mide 1240 px); la columna mide lo de ALBA (`--size-sidenav`, 16rem, en
vez de los 14.5rem de Fluxus) y lleva su raya a la derecha; «Notificaciones» lleva el número en `end` como los
demás destinos (el texto «(N sin leer)» se cortaba en la columna de 232 px y queda para el lector);
`skip={false}` porque ALBA ya tiene su enlace de salto. El cajón es el de Fluxus: se abre con
«Navegación», se cierra con Escape, con la X o al elegir un destino, y el foco vuelve al botón.
Sale `components/atoms/nav-item` (solo lo usaba `SideNav`); el `Sheet` ya no se usa aquí.

## Fase 4: `Dialog`, `Menu`, `Tooltip`, `Toast` (en curso, 3/12)

**Decisión de Jhonny (3/12):** ahora lo que Fluxus 0.19 ya cubre; el resto espera a una versión
de Fluxus con lo que falta (pedido abajo).

**Hecho (3/12):** `atoms/tooltip` sobre el `Tooltip` de Fluxus con `describes={false}` (el texto
repite el nombre del botón: fuera del lector) y 300 ms; `TooltipProvider` queda como paso vacío
para no tocar `app/layout.tsx` ni las pruebas; `tooltip.css` en `globals.css`. `atoms/label` con
`<label>` nativo; `lib/a11y/visually-hidden` sin `Slot` (nadie usaba `asChild`). Sin uso en el
código: `@radix-ui/react-label`, `react-slot`, `react-select`, `react-tabs` y `react-tooltip`;
salen de `package.json` cuando Jhonny los quite.

**Fluxus 0.20 (4/12) y 0.21 (5/12) traen lo pedido.** Hechos sobre ellos: `Dialog`, `Toaster`,
`Sheet` (los modales en un portal a `body`), `Dropdown`/`Menu` y el menú de bloques del editor.
Faltan el visor de imágenes (estudiante, espera al iPhone) y el cajón de `SideNav` (fase 5):
con ellos sale `@radix-ui/react-dialog` y `react-visually-hidden`.

**`Dropdown`/`Menu`: segundo pedido a Fluxus (4/12).** El `Menu` de 0.20 cubre grupos, selección
única, descripción, peligro y apertura controlada, pero no lo que usan 4 de los 9 ficheros:

- Tooltip y menú en el mismo botón (`molecules/menu`, los «⋯» del equipo, y el menú de bloques del
  editor): `useAnchored` engancha `anchor.firstElementChild` (`dist/chunk-5IBUJBKZ.js`), y con
  un `Tooltip` dentro del `trigger` ese hijo es el `span.fx-anchor` del tooltip, no el botón.
- Algo al final de la opción (`endContent`: una flecha, la marca de la cohorte activa; 3
  ficheros) y un título en dos líneas (`multiline`, los avisos): `MenuItem` solo tiene `icon`,
  `description` y `tone` (`dist/react/menu.d.ts:19-33`).
- Un grupo en fila de opciones solo con icono (`layout="row"` + `iconOnly`: el tema en el menú
  del estudiante, `StudentTopNav.tsx:197-213`), con flechas izquierda/derecha.

El visor de imágenes (estudiante) cabe en el `Dialog` de 0.20 con clases propias; espera al iPhone
como el resto del área.

**Lo que se pidió (evidencia en `@fluxus-ui/ui` 0.19.0, `dist/react.d.ts`):**

- `Dialog` y `Sheet` (`react.d.ts:396-425`): solo se abren desde su `trigger`; ALBA los abre
  desde el código (`open`/`onOpenChange` en 10 usos, el cierre de sesión y el visor de imágenes),
  con `description` (`aria-describedby`) y `locked` (sin Escape ni clic fuera mientras guarda).
- `Menu` (`react.d.ts:372-394`): ALBA usa secciones con título, selección única
  (`menuitemradio`), descripción por opción y apertura controlada (`molecules/dropdown`, 9
  ficheros, 3 del estudiante).
- `Toast` (`react.d.ts:463`): el tono solo se ve por el color de una franja
  (`react.js:1093`); ALBA dice la gravedad con palabra e icono (`organisms/toaster`; «color no es
  el único medio», `reference/03-ui/accesibilidad.md`), y sustituye por clave en vez de apilar.
- `SideNav` (fase 5) usa `Dialog` de Radix para el menú del teléfono.

## Fase 3: formularios (en curso, 3/12)

**Decisiones de Jhonny (3/12, `PRODUCT_DECISIONS.md`):**

- `FormField` se queda en ALBA (40 ficheros, sin cambios). El `Field` de Fluxus pone la ayuda
  encima del control, el error sin `role="alert"` y `required` nativo (globos del navegador), y
  `reference/03-ui/accesibilidad.md` pide lo contrario. Por dentro, `FormInput`, `FormSelect`,
  `FormTextarea` y `atoms/input` pasan a `Input`, `Select` y `Textarea` de Fluxus: fuera de un
  `Field`, Fluxus no toca el cableado que pone ALBA (`useWiring` devuelve las props tal cual).
- Alcance: `FormField` para todas las áreas, como `Button`; los controles sueltos, solo en el
  equipo y en las piezas compartidas que usa el equipo. Los del estudiante (9) y los públicos (5)
  esperan al iPhone.
- Casillas y radios pasan a `Checkbox` y `RadioGroup` de Fluxus.

**Puente en `globals.css`:** el campo de ALBA es un pozo (`surface.sunken`,
`reference/03-ui/tokens.md`), el de Fluxus va sobre `surface.base`: `--fx-input-bg` apunta a
`--fx-surface-sunken`. El deshabilitado de Fluxus usa opacidad 0,6; ALBA no (`tokens.md`, «sin
opacidad»): `surface.sunken` + `text.subtle`. El foco lo pone la regla global de ALBA (sin capa,
gana a la de Fluxus).

**Inventario (3/12):** 73 controles sueltos: 38 del equipo, 21 en piezas compartidas, 9 del
estudiante, 5 públicos. Por tipo: 20 `textarea`, 16 casillas, 9 texto, 8 `select`, 5 ficheros,
3 radios, 3 números, 2 correos, 1 contraseña. Los ficheros (`FileDrop`) quedan para la fase 6.

**Hecho (3/12):** `atoms/input` (de cliente), `FormInput`, `FormSelect` y `FormTextarea` sobre
Fluxus; `input.css` y `select.css` en `globals.css`. Texto, número, `select` y `textarea` sueltos
del equipo y del administrador pasan a `Input` de ALBA y a `Select` y `Textarea` de Fluxus
(13 ficheros); la vista Markdown del editor de temas, con `mono`.

**Excepciones (sin equivalente en Fluxus):** los campos en línea de `BlockEditor` (título,
párrafo, título de aviso: sin borde ni fondo, se escribe sobre el bloque) y las marcas de
respuesta correcta de `questions-builder` y `answer-key-builder`, que son casilla o radio según
la pregunta, sueltas en cada fila. **Pedido a Fluxus:** un `Radio` suelto y un campo sin caja.

**Hecho (3/12):** casillas del equipo y del administrador a `Checkbox` (9 ficheros) y
`RowSelection` (con `indeterminate` de Fluxus); los dos grupos de radios con tarjetas
(«¿Qué acepta?» de la actividad y «¿Cómo se completa?» del programa) a `RadioGroup` con
`look="cards"`; `checkbox.css` y `radio.css` en `globals.css`, con el deshabilitado sin opacidad
(caja y anillo en `surface.sunken`, texto `text.subtle`). La casilla mide 18 px y su objetivo
táctil, 44 (el `::after` de Fluxus). `checkbox.css` y `radio.css` usan `:has()` (Safari 15.4).

**Fase 3 en el equipo: hecha, salvo las excepciones.** Queda el estudiante (9) y lo público (5),
cuando Fluxus pase en un iPhone, y los ficheros (fase 6).

## Fase 2b: piezas sin estado (en curso)

**Riesgo abierto (3/12): el suelo de navegadores ya subió para todo el producto.** Las hojas que
carga `globals.css` desde la fase 2a usan `@layer` (todas) y colores `oklch()` (`tokens-attr.css`
181 veces, `alba.css` 127); ninguna usa `light-dark()`, `:has()`, `@container`, `color-mix()`
ni anidamiento (contado en los ficheros). De memoria, sin reverificar: `@layer` pide Chrome 99,
Safari 15.4 y Firefox 97; `oklch()`, Chrome 111, Safari 15.4 y Firefox 113. Un navegador sin
`@layer` descarta los bloques con capa, **también el reset de Tailwind de ALBA** (`alba.base`),
no solo Fluxus; uno sin `oklch()` deja sin color las piezas de Fluxus. **Error mío:** el plan decía
«primero el área del equipo; el de estudiantes, cuando Fluxus pase en Safari y Firefox», y
`Badge`, `EmptyState` y `Breadcrumbs` ya entraron en pantallas de estudiantes (`/aprender/*`).
Falta medir qué navegadores usan los estudiantes antes de seguir en su área.

**Medido (3/12, Vercel Web Analytics, captura de Jhonny, ~100 visitantes con el equipo dentro):**
Chrome 34 %, Mobile Safari 31 %, Chrome Mobile 19 %, Chrome Mobile iOS 13 %, Samsung 2 %, Firefox
1 %. Sin versiones. **El 44 % es WebKit** (Mobile Safari y Chrome en iOS usan el motor de Safari), y
Fluxus solo está probado en Chromium: antes de seguir en el área de estudiantes hay que verlo en
Safari (Mac e iPhone). La versión de Safari la fija la de iOS; `oklch()` y `@layer` piden iOS 15.4.

**Visto en Safari del Mac (3/12, :3030, capturas de solo lectura; la versión de Safari no se
comprobó):** `/aprender` (títulos en Lexend, cifras en Atkinson, acento ALBA), `/personas` (migas,
las cuatro `StatCard`, `Badge` neutro) y las opiniones de una cohorte vacía (migas de cuatro
niveles, `EmptyState`) se pintan igual que en Chromium. **Falta:** un iPhone, y saber cuántos
estudiantes tienen iOS anterior a 15.4.

| Pieza                      | Estado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Orden de las hojas         | Corregido (3/12) dos veces. En dev el tema ALBA llegaba antes que la base de Fluxus: todo entra por `@import` en `globals.css`. En producción Next pone las hojas del paquete antes que las propias: `layers.css` quedaba detrás y `alba.base` (el reset de Tailwind) por encima de Fluxus, con botones sin fondo. Ahora el reset va en `fx.reset.alba` y `layers.css` no existe (`reference/03-ui/tokens.md`, «Capas y orden»)                                                                                                                                                                                                                                                                                                                                                                                      |
| `Button`                   | Hecha (3/12): `atoms/button` se queda en ALBA con su API (`primary` por defecto, `quiet` → `ghost`, `asChild` → `as={…}`, `type` nativo: `submit` si no se dice, porque Fluxus pone `button` y 10 usos dependen del envío implícito) sobre `Button` de Fluxus. Deshabilitado y cargando cambian el fondo, no la opacidad (`.alba-button`, `globals.css`); el «cargando» necesita `spinner.css`. Los 95 ficheros no cambian. **Peso medido:** sin frontera propia, +29 a 34 kB de primera carga (Next manda todo `@fluxus-ui/ui/react`, un solo módulo de cliente); con `'use client'` en `Button` y `ProgressBar` de ALBA, +6 a 8 kB (`/aprender` 222 → 230 kB) y +16 kB en `/familia` y `/personas/registros`. **Pedido a Fluxus:** un módulo de cliente por componente. `class-variance-authority` retirada (3/12) |
| `ProgressBar` (`Progress`) | Hecha (3/12): `atoms/progress-bar` se queda en ALBA, con su API, sobre `Progress` de Fluxus (de cliente); 8 px, pista y tonos de ALBA y `grow` en `globals.css`. **Peso medido** (build de Next, primera carga): +4 a 5 kB en las 8 rutas que la usan (`/aprender` 222 → 226 kB); `/inicio`, que no la usa, igual. Es el código de cliente de Fluxus, que `Button` reutiliza. **Corregido el 3/12:** sin `'use client'` en `ProgressBar` el coste era mayor (ver `Button`)                                                                                                                                                                                                                                                                                                                                           |
| `Alert` (`Message`)        | Hecha (3/12), decisión de Jhonny: `atoms/alert` se queda en ALBA sobre `Message` de Fluxus (tono y rol de Fluxus) con el icono de ALBA dentro, para no dejar la severidad solo en el color (`reference/03-ui/tokens.md`, «Prohibido»). Los 55 ficheros no cambian. **Pedido a Fluxus:** un `icon` en `Message`; con él, la composición sobra. `callout` se queda como está                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `Card`                     | Hecha (3/12): `atoms/card` se queda en ALBA (región con nombre, título, acciones) y su superficie es la `Card` de Fluxus; conserva `elevation-resting`. Sus 7 usos son del equipo y no cambian                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `StatCard` (`Stat`)        | Hecha (3/12), decisión de Jhonny: se queda en ALBA, sobre `Card` y `Stat` de Fluxus, con icono, enlace y cifra de 30 px. El enlace es `Card as={Link}` con `data-link` (`LinkCard` es de cliente y no recibe `Link` desde el servidor). `card.css` y `stat.css` en `globals.css`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `Breadcrumbs`              | Hecha (3/12). 32 ficheros pasan a `@fluxus-ui/ui/markup` con `link={Link}` (el de Next) y `label` en español (`crumbs.label`, añadido en 6 que no lo pasaban); `molecules/breadcrumb` borrada; `breadcrumbs.css` en `globals.css`, y ALBA deja los enlaces a 44 px (Fluxus no lo hace). Cambia el separador: `/` en vez de la flecha                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `EmptyState`               | Hecha (3/12). 32 ficheros (50 usos) pasan a `@fluxus-ui/ui/markup` con `titleAs="p"`; `description` pasa a hijo; `supportEmail` sale a `components/atoms/support-line`; `molecules/empty-state` borrada (excepción a «no se borra», `PRODUCT_DECISIONS.md`, 3/12); `empty.css` en `globals.css`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Badge`                    | Hecha (2/12). 30 ficheros pasan a `@fluxus-ui/ui/markup`, `variant` → `tone`, `error` → `danger`; `components/atoms/badge` borrada; `badge.css` en `globals.css` (desde el 3/12)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## Fase 2a: Fluxus cargado con el tema ALBA (2/12, hecha)

Lo que cambia, en `reference/03-ui/tokens.md`, «Fluxus en la web». Ninguna pantalla usa aún un
componente de Fluxus.

- **Cambia lo propuesto:** el plugin de Tailwind **no** apunta a `--fx-*`. Los dos conjuntos de
  variables salen del mismo origen (`values/*.ts` → `alba.tokens.json` → `alba.css`) y una prueba
  lo vigila; unirlos obligaría a que la clase de tema de ALBA y `data-fx-mode` fueran una sola
  cosa sin que nada lo gane.
- **Probado (en la nube, build de producción, Chromium, página de prueba que no entra al repo):**
  `Button`, `Badge`, `Message`, `Card` con `Stat`, `Progress`, `EmptyState` y `Breadcrumbs`
  pintan con la paleta ALBA en claro, oscuro y «el de mi equipo» con el sistema en oscuro
  (primario `#2563EB` y `#60A5FA`); `color-scheme` correcto en los tres; el CSS de `globals.css`
  llega antes que el de Fluxus. CSP: Fluxus no añade violaciones. La única que sale
  (`pointer-events:none` en el HTML del servidor, hash `1Ojy…`) sale igual en páginas sin
  Fluxus: ya existía, origen sin identificar.
- **Deducido, no comparado página a página:** meter `@tailwind base` en `alba.base` no cambia
  qué regla gana en ALBA. Todas las reglas propias van sin capa, después del reset y con igual
  o más especificidad, y ninguna usa `:where()`.
- **Antes de sustituir piezas (fase 2b), revisado el 2/12:**
  1. `Button` medía 36 px; el de ALBA, 44. **Resuelto:** las alturas de Fluxus siguen a la
     densidad de ALBA (`globals.css`). Medido en Chromium: 44, 36 en compacta y 48 en cómoda.
  2. ~~`Stat` escribe la cifra con `font.mono`~~. **Error mío**, deducido de una captura:
     `stat.css` no fija familia y aplica `tabular-nums` (`@fluxus-ui/ui/css/stat.css`,
     `.fx-stat__value`). Medido: Atkinson con `tabular-nums`. No hay nada que hacer.
  3. ~~Los títulos de Fluxus salen en Atkinson y ALBA los quiere en Lexend~~. **Mal planteado:**
     en ALBA esos títulos son `type-body-emphasis`, Atkinson (`components/molecules/empty-state/EmptyState.tsx:40`,
     `components/atoms/card/Card.tsx:82`). Lo que cambia es el tamaño: Fluxus pone el de
     `EmptyState` y `Card` en `type.heading.size` (24 px). Se decide al sustituir cada pieza.
  4. Para Fluxus: `fontFamily` no admite `var()` (lo entrecomilla). ALBA lo resuelve en
     `globals.css`; mejor que el generador lo acepte.
- **Regresión de la fase 1, corregida:** cinco cifras con `tabular-nums` en un rol de título
  pasaron a Lexend, que no tiene `tnum` (`StatCard.tsx:38`, `opiniones/page.tsx:104`,
  `bento-tiles.tsx:77` y `:110`, `RatingScale.tsx:61`). El plugin las devuelve a Atkinson.

## Fase 0: lo que entregó Fluxus y su auditoría (2/12)

Fluxus dejó en su repositorio, **sin commitear y sin publicar en npm** (allí siguen `ui` 0.18.0,
`core` y `react` 0.13.0 e `icons` 0.4.0), `ui` 0.19.0, `core` y `react` 0.14.0 e `icons` 0.5.0
(`fluxus/SPEC.md`, §14.50). Compilado desde sus fuentes en la nube e instalado con React 18.3.1:

| Comprobación                                                                                  | Resultado                                                                            |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Compilar y `tsc` de los cuatro paquetes                                                       | Sin errores                                                                          |
| Instalar los cuatro juntos con React 18.3.1                                                   | Sin `ERESOLVE` (`ui` pide `icons >=0.5.0`)                                           |
| `<style>` insertado por el código                                                             | Ninguno en `dist`                                                                    |
| HTML del servidor de una página con más de veinte componentes                                 | Ningún atributo `style` (solo aparece con un valor libre, como `Bone width="12rem"`) |
| Página servida con la CSP de ALBA, sin JavaScript                                             | 0 violaciones; la barra al 40 % se pinta                                             |
| La misma, hidratada y usando ayuda, menú, diálogo, panel, aviso, pestañas, deslizador y tabla | 0 violaciones, 0 errores de hidratación, 0 `<style>` en el documento                 |
| `styles-attr.css`                                                                             | 0 usos de `light-dark()`; 19,7 kB en gzip (`styles.css`, 19,0 kB)                    |
| `Sheet`; `DataTable` con `hideBelow` y `expand`                                               | Existen                                                                              |

Lo que sigue abierto:

- **Publicar.** Hasta que estén en npm no se pueden instalar en ALBA ni compilar en Vercel. Con
  `pnpm publish`: `npm pack` deja `workspace:^` en las dependencias y el paquete no instala.
- **Firefox y WebKit** no se han corrido (§14.50, «Límites»). El suelo lo pone la Popover API:
  Chrome 114, Safari 17 y Firefox 125, también con `styles-attr.css`.
- `styles.css` trae toda la librería. ALBA importará las hojas por componente.

## Instalación (2/12, hecha)

Publicados en npm y fijados en `apps/web/package.json`: `@fluxus-ui/ui` 0.19.0, `core` y `react`
0.14.0 e `icons` 0.5.0. La app sube a `icons` 0.5.0 (`apps/mobile/package.json`). El lockfile
cambia solo en lo de Fluxus. `<html>` lleva `data-fx-motion` junto a `data-motion`
(`apps/web/app/layout.tsx`, `lib/motion/preference.ts`).

Todavía ningún fichero importa Fluxus: los cuatro paquetes están en `ignoreDependencies` de
`knip.json` y **salen de ahí con el primer import**. `@fluxus-ui/ui` salió en la fase 2a; `core`,
`react` e `icons` siguen.

## Pedido para el chat de Fluxus (fase 0)

```
ALBA va a usar @fluxus-ui/ui en su web (Next 15.5.28, React 18.3, Tailwind 3.4, CSP con nonce
y sin 'unsafe-inline'). El estudio, con la evidencia, está en
colombia-estudia/plan/14-fluxus-web.md. Hace falta, en este orden:

1. Versiones. @fluxus-ui/ui pide @fluxus-ui/icons ^0.2.0 y la app de ALBA usa icons 0.4.0:
   `npm i @fluxus-ui/ui@0.18.0 @fluxus-ui/icons@0.4.0` da ERESOLVE. Publicar un ui que pida
   ^0.4.0.

2. CSP estricta, sin abrir nada. ALBA sirve `style-src 'self' 'nonce-…'` y no la va a
   cambiar. Regla nueva para todo Fluxus: ni atributo style en el HTML ni <style> insertado.
   a) Fijo, al CSS del paquete: las dos reglas que el core inserta (core/src/cells.ts:373,
      core/src/toplayer.ts:17), el display de react/src/components.tsx:146 y la base de Bone
      (react/src/markup.tsx:120, :129).
   b) De una escala acotada, por atributo y tabla de reglas que emite el generador: Progress
      (ui/src/react/atoms.tsx:125) y Slider (forms.tsx:507) con data-fx-value de 0 a 100; gap
      de Stack, Cluster y Split (ui/src/markup.tsx:21) como paso de la escala de espacio;
      gridMin y columnas (shell.tsx:55, :99); anchos de Bone.
   c) Vivo (muelles, arrastres, medidas), por el.style desde el cliente, como ya hace el core.
   d) Las props style que solo se pasan (forms.tsx:173, :198, :245…) se quedan: es la
      aplicación la que decide.
   Probado en Chromium con esa CSP, sin violaciones: atributo con tabla, el.style y
   adoptedStyleSheets. Añadir a las suites una pasada con `style-src 'self'` que falle con
   cualquier violación en consola. CellsLayout (cells-base.tsx:413) queda fuera por ahora:
   dilo en la SPEC como límite.

3. Movimiento reducido elegido en la aplicación. ALBA lo activa con una cookie y pone
   data-motion="reduced" en <html>. El core solo mira la consulta de medios
   (core/src/tokens.ts:71). Que respete también ese atributo, o dar una forma de decírselo.

4. Navegadores.
   a) Ejecutar las suites en Safari y Firefox (SPEC §14.5, pendiente 3; §14.17, límite 1).
   b) tokens.css usa light-dark() en 44 sitios. Una opción del generador que emita los modos
      por atributo (data-fx-mode), sin light-dark(), para navegadores anteriores a 2024.

5. Componentes que ALBA usa y faltan:
   a) un panel lateral (Sheet), con el movimiento del core;
   b) en DataTable: ocultar columnas por ancho del contenedor y filas que se expanden;
   c) los nombres por defecto están en inglés («Skip to content», «Notifications», «Close»):
      confirmar que todos se pueden pasar por props y listarlos en la documentación.

Planea primero, ejecuta por puntos y audita al final de cada uno, con file:line. Deja la
publicación en npm preparada; publico yo.

No commitees nada.
```

## Cierre (6/12)

Medido en la nube contra el criterio de salida, con el árbol del Mac de hoy:

| Criterio                                                 | Estado                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Radix, `motion` y `lucide-react` fuera de `package.json` | Hecho (`apps/web/package.json`). En el lockfile solo queda el Radix que trae `expo-router` en mobile                                                                                                                                                                                                       |
| Ningún `<input>`, `<select>` ni `<textarea>` suelto      | Hecho salvo lo decidido: los `hidden` (filtros de Personas, `FormDate`), los 2 `datetime-local` de sesiones en vivo (sin equivalente) y los 2 archivos (entrega y editor de bloques)                                                                                                                       |
| `apps/web/components` solo con piezas del dominio        | Lo que queda en `atoms`/`molecules`/`organisms` son capas de ALBA sobre Fluxus decididas una a una (API propia, destinos por capacidad, tono de marca)                                                                                                                                                     |
| Web y app leen el mismo tema                             | Hecho en la fase 1 (`theme:native --check`)                                                                                                                                                                                                                                                                |
| Contraste en cero fallos                                 | 94 pruebas de `packages/design-tokens/src/contrast.test.ts` pasan                                                                                                                                                                                                                                          |
| axe en cero fallos                                       | Pasa (Jhonny, 6/12): `public.spec.ts` mide con axe la portada, el inicio de sesión, la política de datos, eliminar datos, un certificado inexistente y el registro hasta la fecha de nacimiento con el calendario abierto, en escritorio, 320 px y movimiento reducido. Las áreas con sesión no tienen axe |
| Primera carga de `/aprender` no sube                     | 222 kB antes de la fase 2 → 167 kB (build de producción, Fluxus ui 0.25)                                                                                                                                                                                                                                   |

También: depcruise sin violaciones (1011 módulos) y knip sin hallazgos de la web; `knip.json` deja de
ignorar los siete paquetes de Radix que ya no existen.

## Criterio de salida

`apps/web/components` solo tiene piezas del dominio; Radix, `motion` y `lucide-react` no están en
`package.json`; web y app leen el mismo tema; el contrato de contraste y axe siguen en cero
fallos; el peso de la primera carga de `/aprender` no sube más de lo que se mida en la fase 1.

## Pedido 14: botón flotante de ayuda (14/12, Cristian)

Lo que pidió Cristian: un botón de ayuda flotante abajo a la derecha, en la web y en la app, que se
esconde al bajar y vuelve al subir. Evidencia leída el 14/12:

- Fluxus no tiene ninguno: ni botón flotante ni algo que mire hacia dónde se desplaza la página.
  Los `addEventListener('scroll'…)` de `core` solo recolocan lo anclado (`core/src/menu.ts:192`,
  `tooltip.ts:177`, `datepicker.ts:300`, `combobox.ts:82`) y el de `ui/src/react/carousel.tsx:87`
  cuenta su fila.
- Web de ALBA: el contacto con el tutor ya va en la barra superior (`StudentTopNav.tsx:156`) y,
  bajo `lg`, en la barra de pestañas fija de abajo (`StudentTabBar.tsx:56`, `:72`). El enlace sale
  de `primaryContact` (WhatsApp o correo, `features/marketing/contact-links.ts:32`) con el mensaje
  `learn.aside.helpMessage` (`app/(student)/layout.tsx:43`).
- App de ALBA: el área del estudiante (`apps/mobile/app/aprender/_layout.tsx:17-30`, `NativeTabs`)
  no tiene ningún acceso a ayuda. `@fluxus-ui/native` 0.4.0 tiene `Screen` con `scrollProps`
  (`native/src/screen.tsx:20-21`), Reanimated y safe-area (`native/package.json:71-72`).

**Decisión pendiente en ALBA, no en Fluxus:** con el botón flotante en el teléfono, la pestaña
«Tutor» de la barra de abajo sobra o se queda. Se decide al integrarlo.

```
Pedido 14 de ALBA: un botón flotante de ayuda, en @fluxus-ui/ui y en @fluxus-ui/native.
El estudio, con la evidencia, está en colombia-estudia/plan/14-fluxus-web.md, «Pedido 14».

Hoy no hay nada parecido: ni botón flotante ni un observador de hacia dónde se desplaza la
página (los listeners de scroll de core solo recolocan lo anclado: core/src/menu.ts:192,
tooltip.ts:177, datepicker.ts:300, combobox.ts:82).

1. Web (@fluxus-ui/ui). Un componente, el nombre lo eliges tú (FloatingAction, por ejemplo):
   a) Fijo abajo al final de la línea (derecha en ltr, izquierda en rtl), con
      env(safe-area-inset-bottom) y del costado. Por encima del contenido y por debajo de Dialog,
      Sheet, Menu, Tooltip y Toast.
   b) Una forma de subirlo por encima de una barra fija de abajo que es de la aplicación (la de
      ALBA está bajo lg y tiene su alto). Sin atributo style (CSP, §14.50): por variable CSS que
      la aplicación pone en su hoja, o por atributo con tabla.
   c) Se esconde al bajar y vuelve al subir, con un umbral para que no tiemble. Se ve siempre
      arriba del todo. Mira la ventana por defecto, o la caja que se le pase.
   d) Nunca escondido con el foco: si le llega el foco con el teclado, aparece (WCAG 2.4.11).
      Escondido no se sale del orden del foco por eso mismo; dime si propones otra cosa.
   e) En pantalla táctil, se esconde mientras un campo de texto tiene el foco: el teclado lo
      empujaría encima de lo que se escribe.
   f) Movimiento: entra y sale deslizándose con el movimiento del core; con movimiento reducido
      (la consulta de medios o data-motion="reduced" en <html>), sin deslizar.
   g) Es un enlace (href, y target/rel para uno externo: el de ALBA abre WhatsApp) o un botón.
      Icono y texto. Extendido (icono + texto) desde un ancho de su caja o de la ventana, y solo
      icono por debajo, de 56 px, con el texto como nombre accesible (label in name, 2.5.3).
   h) Una prop para no pintarlo (ALBA lo quita en el modo tarea del player y del examen).
   i) No se imprime.
   j) Todos los textos por props, sin inglés por defecto que se cuele.
   k) Suites: CSP estricta sin violaciones, axe, movimiento reducido, rtl, el foco lo muestra, y
      bajar/subir en Chromium y WebKit.

2. App (@fluxus-ui/native 0.4.0). El mismo componente:
   a) Abajo al final, sobre la barra de pestañas (ALBA usa NativeTabs de Expo Router) y el área
      segura.
   b) Se esconde al bajar y vuelve al subir con el ScrollView de Screen: un hook que dé el
      onScroll para scrollProps (native/src/screen.tsx:20-21) y lo que necesita el botón.
   c) Animado con Reanimated en el hilo de UI; con «Reducir movimiento» del sistema, sin
      deslizar.
   d) Se esconde con el teclado abierto.
   e) accessibilityRole de enlace o botón, con su nombre; la háptica de toque de Fluxus al
      pulsar.
   f) Extendido o solo icono, como en la web.

Planea primero, ejecuta por puntos y audita al final de cada uno, con file:line. Documenta en
la SPEC como «ALBA, pedido 14». Deja la publicación en npm preparada (ui y native); publico yo.

No commitees nada.
```

### Integración (15/12): `FloatingAction` en ALBA

Fluxus publicó `@fluxus-ui/ui` 0.27.0 y `@fluxus-ui/native` 0.5.0 (`npm view`, 15/12). En
`apps/web/package.json` y `apps/mobile/package.json` y en el lockfile solo cambian sus dos
entradas (versión e integridad; las dependencias de los paquetes no cambian):
`pnpm install --frozen-lockfile` lo da por bueno. **En el Mac hace falta `pnpm install`.**

**Web.**

- `app/(student)/layout.tsx:74-82`: `FloatingAction` con el mismo `advisor` del layout
  (`primaryContact`); sin `advisor`, no se pinta. Ventana como `scroller` (el layout no tiene caja
  propia). `label` «¿Necesitas ayuda?» y `aria-label` que empieza por ese texto
  (`learn.aside.fab*`, `messages/es-CO.json:1597-1599`). El icono va sin clase de tamaño: lo
  dimensiona Fluxus (24 px medidos).
- `app/globals.css:34` importa `floating-action.css`; `:242-250`: `--fx-floating-action-offset: 63px`
  bajo 1024 px y `.task-mode .fx-floating-action { display: none }` en cualquier ancho.
- 63 px: alto de `[data-student-tabbar]` medido a 390 y 1000 px con el CSS compilado de ALBA y el
  marcado de `StudentTabBar` (Chromium, sin sesión: la app real no corre en la nube). El alto lo
  fijan los tokens (6 + 50 + 6 + 1 px de borde; la línea del rótulo es 1,5 × su letra), no la
  familia de letra. Fluxus midió 61 en su réplica, sin el tema ALBA. **Confirmarlo en el
  navegador** con `document.querySelector('[data-student-tabbar]').offsetHeight` bajo 1024 px.
- Comprobado en Chromium con `style-src 'self'; script-src 'self'` (página de prueba con el CSS
  compilado, el marcado de la barra y el botón): sin violaciones de CSP; a 390 px queda a 79 px del
  borde (16 + 63, justo sobre la barra) y a 1024 a 16; se va al bajar (`data-hidden`) y vuelve al
  subir; escondido, el tabulador lo trae; en modo tarea y al imprimir, `display: none`; solo icono
  de 56 px a 390 y extendido a 1024. **Sin probar:** WebKit (no está en la nube), la app real con
  su CSP con nonce y `next build` (la nube no llega a Google Fonts).
- Los toasts salen en la misma esquina y lo tapan mientras se ven (lo pedido: por debajo de Toast).

**La pestaña «Tutor» (`StudentTabBar.tsx:72`), decisión de Jhonny:**

1. Quitarla: en el teléfono la ayuda es solo el botón flotante y la barra queda con sus destinos.
   Contra: al bajar el botón se va, y la ayuda vuelve solo al subir.
2. Dejar las dos: la pestaña siempre a la vista y el botón encima. Contra: dos accesos al mismo
   sitio a 79 px uno del otro.

**App.**

- `src/ui/brand.tsx:383-415`: `BrandScreen` recibe `help`, llama a `useScrollHide()`, pasa sus
  `scrollProps` a `Screen` solo con `help` y pinta `HelpAction` como hermano de `Screen`.
- `src/ui/help.tsx`: el contacto es el de `GET /api/me/profile` (`support`, el mismo de «¿Algún
  dato está mal?» en `src/account/Profile.tsx:81`), pedido una vez mientras la app está abierta;
  WhatsApp con solo dígitos y el mensaje de la web ya escrito, o correo; sin ninguno, nada. Es
  enlace (`href`: Fluxus lo abre y le da `role="link"`). Icono `chat` o `help` (`icons` 0.5.0 de la
  app no tiene `mail`).
- Con `help`: Mi ruta (`src/learn/Route.tsx:195`), Pagos (`AccountScreen.tsx:133`), Perfil
  (`Profile.tsx:169`) y el calendario oculto (`CalendarScreen.tsx:86`). No en las del equipo ni
  en el acceso.
- `enableHaptics()` ya se llama en la raíz (`app/_layout.tsx:81`).
- Pruebas: `jest.setup.js` deja `HelpAction` en nada para las pantallas (pide el contacto y
  necesita la zona segura); `__tests__/help.test.tsx` lo prueba solo y `brand.test.tsx` que
  `BrandScreen` se lo pasa.
- **Pendiente en el dispositivo (iPhone y Android):** que quede sobre `NativeTabs` y no detrás (si
  no, `offset`); que se vaya al bajar y vuelva al subir; que el teclado lo esconda; VoiceOver y
  TalkBack («¿Necesitas ayuda? Escríbele a tu tutor por WhatsApp, enlace»); «Reducir movimiento».
  Reanimated de la app es 4.7.1 y Fluxus lo probó con 4.8.0.

**Corrección:** en «Lo que hay» puse que la app del estudiante no tenía ningún acceso a ayuda. No
era exacto: el perfil ya tenía «¿Algún dato está mal? Escríbenos» (`src/account/Profile.tsx:81`),
que escribe a la institución.

**Decisión (Jhonny, 15/12): opción 1.** Se quita la pestaña «Tutor» de `StudentTabBar`: en el
teléfono la ayuda es el botón flotante; en escritorio sigue además el enlace de la barra superior
(`StudentTopNav.tsx:156`). La barra no cambia de alto (cada pestaña mide lo mismo), así que los
63 px siguen valiendo.
