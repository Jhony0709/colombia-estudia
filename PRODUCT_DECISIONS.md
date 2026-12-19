# Product Decisions

Decisiones cerradas. No se reabren sin información nueva significativa.
Las marcadas **PROPUESTA** las decide Jhonny; están aquí para que la discusión tenga un texto.

---

## 2026-09-09 — Stack: el de don-pepo, sin mobile — **SUPERADA en lo móvil el 27/11**

**Decisión**: Next.js 15 App Router + TypeScript strict, Supabase (Postgres, Auth, Storage),
Prisma, Radix + Tailwind con tokens propios, TanStack Query, Jest + Playwright, Storybook,
next-intl. Vercel. pnpm + turbo. Sin app móvil: PWA responsive.

**Razón**: la doctrina, el tooling y la memoria muscular ya existen y están probados.

## 2026-09-09 — Sin pasarela de pago en el MVP — **SUPERADA el 14/9**

**Decisión original**: `Payment` con método `TRANSFER | BRE_B | CASH | GATEWAY`; operaciones
confirma los pagos manuales contra el extracto. Pasarela en fase 2, solo si se pide.

**Superada** por "Paridad con la propuesta competidora" (más abajo): Wompi entra al MVP.
Lo que se conserva: transferencia y Bre-B siguen siendo el camino sin comisión y la
plataforma sigue siendo de conciliación, no de recaudo.

**Razón**: Wompi cobra 2,65 % + $700 + IVA por transacción; transferencia y Bre-B cuestan
cero. El trabajo de la plataforma es la conciliación, no el recaudo.

## 2026-09-09 — El PIAR es una entidad ejecutable, no un archivo

**Decisión**: `Accommodation` por matrícula; el motor de evaluaciones la aplica; el intento
congela una copia. Nunca guarda diagnóstico.

## 2026-09-14 — Prisma + capacidades en TypeScript; RLS como defensa en profundidad

**Decisión**: acceso a datos vía Prisma desde el servidor de Next, con un cliente extendido
que inyecta `institutionId`. Autorización en `packages/domain/src/capabilities.ts`. RLS
activo con políticas que deniegan todo a `anon`/`authenticated`.

**Alternativa descartada**: "Supabase puro" (SQL migrations + supabase-js + RLS como
autorización). Válida, con menos capas; descartada porque las reglas del dominio no se
expresan como políticas de fila y acabarían en TypeScript de todas formas.

**Costo asumido**: el aislamiento por institución depende del cliente extendido y de un
test de integración por tabla.

## 2026-09-14 — `LearningEvent` desde el día 1

Tabla append-only con cada acción del estudiante. Sin consumidor en el MVP. Cuesta un
`insert`; sin ella no hay pasado que analizar. Adoptada de la propuesta externa del 14/9.

## 2026-09-14 — El cliente es Valida YA: programa en cohortes, no colegio

**Decisión**: el modelo es `Institution → Program → Module → Cohort → Enrollment`. No hay
grados, grupos ni año lectivo. La cohorte es la unidad comercial y académica; puede
pertenecer a un aliado (B2B).

**Razón**: el análisis de validaya.com (`docs/analisis-validaya-learndash.md`) muestra un
bachillerato acelerado en cohortes de ~6 meses, varias al año, con aliados, 100 inscritos
activos y sin rol de profesor. Corrige el modelo K-12 del 9-14/9, que partió de la palabra
"colegio" sin verificar.

**Consecuencia asumida**: la propuesta externa del 14/9 tenía razón en `Cohort` y se había
descartado por error.

## 2026-09-14 — Multitenancy por institución desde el día 1

**Decisión**: `Institution` como raíz de tenancy en todas las tablas, aunque el primer y
único cliente sea Valida YA.

**Razón**: el plan es ofrecer el sistema a otras entidades que hagan lo mismo en otro
lugar. Añadir el tenant después toca cada tabla y cada consulta.

## 2026-09-14 — Video en Vimeo; Mux fuera

**Decisión**: `MediaAsset.provider = VIMEO` es el proveedor del MVP. Se conservan los ids
actuales. La abstracción de proveedor se mantiene.

**Razón**: 130 de 220 temas ya tienen video en Vimeo y ningún archivo de video vive en
WordPress. Vimeo ya da streaming adaptativo, subtítulos y restricción por dominio.
Corrige "un colegio no es una plataforma de video" del 14/9: aquí el video es central.

## 2026-09-14 — El contenido es Markdown

**Decisión**: `LessonVersion.content` es Markdown (CommonMark + GFM + directivas
`::video`, `::audio`, `::pdf`), con recursos referenciados por `asset:<id>`. El editor
soporta pegar imágenes al estilo GitHub (sube, crea `MediaAsset`, inserta, pide `alt`).

**Razón**: texto plano, portable, diffable, destino natural del OCR, render semántico
limpio para lectores de pantalla. El editor es una capa; el formato no depende de él.
Reemplaza la decisión anterior de JSON de Tiptap para lecciones (las evaluaciones siguen
en JSON validado).

## 2026-09-14 — Dos caminos para el contenido existente, un destino

**Decisión**: se soportan ambos. (1) Transcripción a Markdown estandarizado vía OCR con
revisión humana en el editor: es el destino. (2) PDF o imagen como **legado**, importado
con `MediaAsset.legacy = true` y publicado con `LessonVersion.legacyException` auditada y
con fecha de conversión: es el puente. La validación estricta aplica a todo contenido nuevo;
la excepción solo la puede crear el importador, nunca el editor.

**Razón**: 110 temas por curso son imágenes de páginas de PDF. Exigir transcripción antes
de migrar bloquearía el lanzamiento; migrar sin plan de conversión perpetuaría contenido
inaccesible. El puente tiene fecha y lista visible.

> **Superada el 18/9.** Sin importación no hay contenido existente: queda un solo camino,
> el (1), y la excepción salió del código y del schema. Ver las dos entradas del 18/9.

## 2026-09-14 — Mora: absoluta para menores, pendiente de asesoría para adultos

**Decisión**: para matrículas de menores, ningún flag de `RestrictionPolicy` toca el
acceso académico (SU-624/99, T-666/13). Para adultos, la suspensión de contenido por mora
**no existe como columna** hasta que un abogado confirme que procede; entonces se añadirá
`suspendContentAccessForAdults`, solo para `isMinorAtEnrollment = false`, con acuerdo de
pago ofrecido antes y auditoría. `RestrictionPolicy` se conserva con sus flags no
académicos y `PaymentAgreement` como estado de primera clase.

**Razón**: la jurisprudencia que fundamentó "nunca" protege a menores en colegios; para
adultos en un programa privado la relación es más contractual, pero no está verificado.

## 2026-09-14 — Progreso con evidencia

**Decisión**: `COMPLETED` lo decide `lesson-completion.ts` con `LessonProgress.evidence`
según la forma del contenido (video al 90 % o transcripción leída; Markdown hasta el final
con tiempo mínimo; legado visto con tiempo mínimo), no un botón. `source` distingue
`EVIDENCE`, `IMPORTED` y `MANUAL` (operaciones, con motivo y auditoría).

**Razón**: el "30 % completado" de LearnDash es cuántos pulsaron "marcar como completado".
No significa nada para un aliado ni para el estudiante.

> **Corregida el 18/9.** La forma "legado" ya no existe: `LessonForm` es `VIDEO`,
> `MARKDOWN` o `SUBMISSION`.

## 2026-09-14 — Preguntas como JSON versionado, no como tablas

Ver `reference/04-business-logic/contenido-y-evaluaciones.md`. Deliberado.

## 2026-09-14 — Fuera del MVP, explícitamente

Realtime, IA (tutor, generación de quizzes, pgvector), gamificación, competencias/DBA como
motor (queda `learningObjective` como texto), certificados verificables, contrato de aliado
que agrupe cuotas, varias sedes, app móvil, pasarela, DIAN, Mux.

> **27/11:** la app móvil sale de esta lista («App móvil con Expo y `@fluxus-ui/native`»).

Ninguna requiere cambiar el modelo para entrar después.

**Gamificación** queda fuera indefinidamente: premiar clics con XP es lo contrario de lo
que un programa de bachillerato le pediría a la plataforma.

(Actualizado 14/9: certificados, sesiones en vivo, entregas y pasarela **entran** al MVP
por paridad con la propuesta competidora. `open_text` sigue fuera: la entrega de actividad
lo cubre.)

## 2026-09-14 — Auditoría de fase 0: 48 hallazgos, 41 aplicados

Tres paneles (PO+CMO, CTO+arquitectura+BD, UX+a11y) revisaron todo. Lo aplicado y lo
descartado, con motivo, en `docs/auditoria-fase0.md`. Las decisiones que cambiaron el
modelo:

- **`institutionId` en todas las tablas**, también en las hijas (aislamiento verificable
  por tabla). FK compuestas por tenant quedan para endurecimiento.
- **La asignación es (cohorte, tema)**; la versión asignada puede cambiar (auditado) y el
  progreso recuerda con qué versión se recogió. `invalidatesProgress` reabre un tema solo
  cuando el autor lo marca.
- **Las reglas del intento viven en `AssessmentVersion`** (`maxAttempts`, `timeLimitMinutes`,
  `passPercent`, `reviewPolicy`), no en el contenedor.
- **`answerKey` separado** y excluido del cliente Prisma por defecto.
- **Cuotas de acuerdo como `Installment`**, no JSON; `Payment` se anula, no se borra.
- **Capacidades con alcance** (`Map<Capability, Scope[]>`); test "misma institución, otra
  cohorte → 403" por endpoint.
- **Estados por tiempo derivados** + un job diario (Vercel Cron); sin colas.
- **Recuperación de contraseña, reinvitación, flujo de invitación con consentimiento.**
- **Contenido**: LaTeX (`$…$`) y `:lang[]{}` en el contrato; `captionsSource` distingue
  subtítulos automáticos de revisados; `LessonVersionAsset` une versión y recursos.
- **Secuencia y aprobación** definidas: evaluaciones después de sus temas; en `LINEAR`
  bloquean el módulo siguiente; `DIAGNOSTIC` primero y no cuenta.
- **Intento vencido con respuestas guardadas se entrega y califica**; `EXPIRED` solo sin respuestas.
- **Marca por institución** (`Institution` con logo, color, contacto, política de datos,
  dominio); el remitente de correo ya no es una variable de entorno.
- **Importación idempotente** (`sourceRef`, `ImportRun`); fuente = dump SQL + WXR.
- **Retirados**: `hideOptionalActivities` (sin `Lesson.isOptional`) y `simplifiedContent`
  (sin variante). Un flag sin efecto engaña.
- **`open_text`** (calificación manual) fuera del MVP: la muestra es 100 % respuesta única.
- **Staging y prod desde la fase 1**, migraciones por CI, Sentry desde el primer handler.
- **Centro de notificaciones en el MVP**: el correo de muchos migrados no es fiable.

## 2026-09-14 — Las 11 decisiones de la auditoría, cerradas por Jhonny

| #   | Decisión                                                                          | Consecuencia                                                                                                                                                                                                                                      |
| --- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Corte con LearnDash: solo cohortes nuevas.** Las en curso terminan en LearnDash | El importador migra **contenido** (programa, módulos, temas, videos, evaluaciones, preguntas), no personas ni progreso. Las personas de la primera cohorte nueva entran por CSV. `ProgressSource.IMPORTED` queda para un futuro; hoy no se usa    |
| 2   | `accessUntil` de migrados: no aplica                                              | Sin matrículas migradas                                                                                                                                                                                                                           |
| 3   | **Dominio propio por cliente** desde el MVP                                       | `Institution.primaryDomain` obligatorio en la práctica; `middleware.ts` resuelve el tenant por host; alta en Vercel y en la lista de embeds de Vimeo por cliente. Sin subdominios de `colombiaestudia.co` por ahora                               |
| 4   | Marca: solo "Colombia Estudia" por ahora                                          | Sin verificación en la SIC por ahora; marca blanca por institución igual (`Institution` con logo, color, remitente)                                                                                                                               |
| 5   | **Legado: "texto automático"**                                                    | El borrador OCR sin revisar se muestra como alternativa textual con el aviso "Texto generado automáticamente; puede contener errores", para lectores de pantalla y búsqueda. La revisión humana sigue siendo el destino                           |
| 6   | Subtítulos: nadie por ahora                                                       | Los videos migrados publican bajo la excepción de legado con `captionsSource AUTO` o `NONE`. La regla estricta aplica a videos nuevos. Un estudiante con `requiresCaptions` ve el aviso y "Pedir versión accesible"                               |
| 7   | **`/familia` fuera del MVP**                                                      | Sin login de acudiente. Si hay un menor en una cohorte, el consentimiento lo firma el acudiente **en papel** y operaciones lo registra (`Consent.channel = PAPER`); `Guardianship` se registra igual. La regla de mora para menores sigue intacta |
| 8   | `PARTNER_PAID` en UI: "una entidad aliada"                                        | Glosario actualizado; no se nombra al aliado al estudiante                                                                                                                                                                                        |
| 9   | Backups: **Supabase Pro basta** (diarios, 7 días)                                 | Sin PITR. Restauración probada en fase 6                                                                                                                                                                                                          |
| 10  | Suspensión de acceso a adultos por mora: después                                  | Sigue sin columna                                                                                                                                                                                                                                 |
| 11  | Plan de Vimeo: después                                                            | Pendiente antes de la salida a producción: restricción de embed por dominio                                                                                                                                                                       |

## 2026-09-14 — Paridad con la propuesta competidora (Zona 57) y por encima

Valida YA recibió una propuesta de un LMS en WordPress (Zona 57, 16 semanas). Se decidió
por nosotros; el compromiso es **dar lo mismo y mejor**. Lo que esa propuesta incluía y el
MVP no tenía, entra al MVP:

| Ofrecían                                            | Entra como                                                                                                                                                                           |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Clases en vivo (Zoom u otra)                        | `LiveSession`: enlace, fecha, recordatorio, grabación como recurso. Sin API de videoconferencia                                                                                      |
| Certificados automáticos por módulo y diploma final | `Certificate` (`MODULE`, `PROGRAM`) con código público verificable en `/certificado/[code]`. Constancia de finalización, no el título de bachiller. **Nunca condicionada a cartera** |
| Entregables prácticos                               | `Submission`: texto y/o archivo por tema `requiresSubmission`, revisión por instructor, `APPROVED` completa el tema. Es lo que los temas "ACTIVIDAD" necesitaban                     |
| Pasarela de pagos (tarjeta, débito, PSE)            | Wompi checkout + webhook idempotente (`Payment.gatewayRef`). Transferencia y Bre-B siguen siendo gratis; el estudiante elige                                                         |
| Calendario académico                                | `/aprender/calendario`: fechas de cohorte, `dueAt`, sesiones en vivo                                                                                                                 |
| Biblioteca digital y recursos descargables          | `/aprender/biblioteca`: recursos por módulo desde `LessonVersionAsset`                                                                                                               |
| Sitio institucional (Home, Nosotros, FAQ…)          | **No lo construimos**: validaya.com sigue en WordPress como sitio público sin LearnDash; la plataforma vive en su propio dominio                                                     |
| Correos automáticos, recordatorios                  | Ya estaba: job diario + centro de notificaciones + Resend                                                                                                                            |
| Paneles por rol, reportes, seguimiento              | Ya estaba, con evidencia real y exportación                                                                                                                                          |

Lo que ellos no ofrecían y nosotros sí: accesibilidad AA validada en el contenido, PIAR
ejecutable, una fuente / N cohortes sin clonar, cartera con acuerdos y jurisprudencia,
contenido en Markdown portable (sin lock-in de plugins), auditoría, aislamiento
multitenant. Ver `docs/propuesta-comercial-validaya.md`.

## 2026-09-14 — Accesibilidad: WCAG 2.2 AA y tres principios propios

**Decisión**: el objetivo pasa de 2.1 AA a **2.2 AA** (superconjunto; cumple la Resolución
MinTIC 1519). Se adoptan tres principios por encima de WCAG (todo video con alternativa
textual; toda actividad completable sin ratón, color, sonido ni tiempo estándar; la
accesibilidad nunca impide medir el aprendizaje), un módulo `apps/web/lib/a11y/` como SSOT
de anuncios, foco y preferencias, transcripción sincronizada (WebVTT), preferencias de
lectura por persona, y Definition of Done con accesibilidad.

**Razón**: revisión de una propuesta externa de accesibilidad (14/9). Se descartó de ella
el marco europeo (EAA, EN 301 549, RGAA: no aplican en Colombia) y el modelo de ajustes por
evaluación (el nuestro, por matrícula, es el correcto para el PIAR).

## 2026-09-14 — PROPUESTA: modelo comercial

Valida YA como socio de diseño: implementación reducida + licencia mensual, propiedad
intelectual 100 % nuestra por contrato. Referencias de mercado: un LMS por estudiante
activo para la parte de aprendizaje, y Q10 Básico ($920 k + $4 k/estudiante al mes) solo
como comparable de la parte administrativa —no es competidor de un programa en cohortes.
Propuesta de valor en `docs/propuesta-de-valor.md`. Lo decide Jhonny y lo revisa un
abogado antes de firmar nada.

## 2026-09-16 — Un solo tenant fijo en el primer alcance

**Decisión**: hasta tener el producto completo, la aplicación sirve una única institución,
`Institution.slug = colombia-estudia`, fijada en código (`apps/web/lib/authz/tenant.ts`). La
resolución del tenant por host (`Institution.primaryDomain`, decisión #3 de la tabla de
arriba) queda implementada en el middleware pero aplazada hasta la segunda institución.

**Consecuencia**: `getRequestContext()` resuelve por slug; el script de §10 crea esa
institución con ese slug; en desarrollo local no hace falta dominio ni override. `primaryDomain`
sigue siendo obligatorio en el schema y se rellena con el dominio de staging.

## 2026-09-16 — Alcance del MVP: happy paths de negocio, externos detrás de interfaces

**Decisión**: el MVP no exige cerrar las integraciones externas (Resend, Wompi, Vimeo,
Sentry en producción); exige los caminos felices de negocio funcionando de punta a punta.
Cada integración se implementa detrás de una interfaz con un adaptador local (consola,
stub) que permite recorrer el flujo sin la cuenta externa, y el adaptador real se conecta
cuando existe la credencial.

**Consecuencia**: `lib/mail` con `ConsoleMailer` hasta tener `RESEND_API_KEY`; el enlace de
invitación no se expone en la UI de operaciones (quien lo tenga puede fijar la contraseña del
estudiante y firmar la política en su nombre): en local y staging se lee en los logs.

## 2026-09-17 — Tipografía: una sola webfont, Atkinson Hyperlegible Next

**Decisión**: el producto usa una única familia, Atkinson Hyperlegible Next, self-hosted
con `next/font/local` desde `apps/web/app/fonts/`. Esto **revierte** la línea "fuentes del
sistema (sin webfonts en el MVP)" de `plan/11-ux.md`, que queda corregida.

Descartadas por el camino:

- **Plus Jakarta Sans para títulos + Lexend para el resto** (propuesta inicial). Dos
  geométrico-humanistas contemporáneas no dan contraste real: la jerarquía ya la carga el
  sistema de roles por peso y tamaño. Material admite una segunda familia solo para
  `display`, pero en web el `h1` de display suele ser el elemento LCP, que es el peor sitio
  posible para una segunda descarga.
- **Lexend sola**. Bloqueada por un hecho técnico: el fichero variable de Lexend **no trae
  la feature OpenType `tnum`** y sus dígitos son proporcionales (el `0` mide 607 unidades y
  el `1` mide 500 sobre un em de 1000; la diferencia crece con el peso). Eso convierte
  `font-variant-numeric: tabular-nums` de `.type-data` en una instrucción muerta y rompe la
  alineación de notas, cuotas y el cronómetro —sin que nada falle ni avise. Además, su
  fichero variable solo tiene el eje `wght`: el eje de anchura sobre el que se construye
  toda la investigación de legibilidad de Lexend ni siquiera está presente.

**Por qué Atkinson Hyperlegible Next**: trae `tnum` y sustituye los diez dígitos por un
juego de 632 unidades constante en 400, 600 y 700 (verificado con fontTools). Pesa 20,1 KB
en woff2 tras recortar el eje `wght` a 400–700 y subsetear al rango `latin`. Y su tesis de
legibilidad —desambiguar caracteres parecidos (I/l/1, O/0, b/d), diseñada por el Braille
Institute para baja visión— es una propiedad que se comprueba mirando, no un estudio de
velocidad de lectura sin replicación independiente.

**No se afirma** en ningún material comercial que la fuente "aumenta la velocidad de
lectura". Esa afirmación no es sostenible con la evidencia pública y no la vamos a hacer.

**Consecuencias**:

- El eje de familia pasa a estar tokenizado (`fontFamily.sans` en el plugin de
  design-tokens, alimentado por `--font-sans`). Hasta hoy la app heredaba en silencio el
  stack por defecto de Tailwind: cumplía "sin webfonts" por accidente, no por contrato.
- Sin cursiva: Google Fonts no publica un variable italic de esta familia y un segundo
  fichero duplicaría el peso. El navegador sintetiza la oblicua hasta que se revise en
  Fase 3, con el renderizado de contenido.
- Antes de adoptar cualquier otra fuente hay que comprobar `tnum`. El procedimiento está
  en `apps/web/app/fonts/README.md`.
- Queda por medir el LCP en staging contra el presupuesto de 2,5 s en 4G lento
  (`plan/10-endurecer-y-lanzar.md`). Si no pasa, se revierte a fuentes del sistema.

## 2026-09-17 — Vimeo: se guarda el id y no el hash de privacidad

**Decisión**: `MediaAsset.providerRef` guarda **solo el id numérico** del video. El hash de
privacidad de un video no listado (`vimeo.com/{id}/{hash}`, `?h={hash}`) se reconoce al
pegarlo pero **no se almacena**.

Es la opción A de las tres que se plantearon; las otras eran guardar `"{id}:{hash}"` en el
mismo campo (sin migración, pero `providerRef` dejaría de ser "el id" y todo el que lo lea
tendría que partirlo) o añadir una columna opcional (limpia, con migración).

**Por qué se sostiene**: el contrato ya lo daba por hecho —
`reference/06-external-integrations/README.md:22-24` dice que el embed se protege
**restringiendo el dominio** en Vimeo, es decir, que el id basta para reproducir. Guardar el
hash no añadiría seguridad; solo haría falta si los videos fueran no listados.

**Qué la invalida**: que los videos de Valida YA resulten ser **no listados**. En ese caso el
reproductor no monta el video con el id solo, y hay que pasar a la opción de la columna.

**Cómo se detecta antes de que duela**: `registerVimeoVideo` devuelve `unlisted: boolean` —
verdadero cuando lo que se pegó traía hash. La pantalla del editor (§3) tiene que
**enseñarlo** al registrar el video, no tragárselo: es la única señal de que este supuesto no
se sostiene, y el sitio donde se descubriría sin ella es el reproductor en blanco, en la
Fase 4.

**Pendiente heredado del contrato**: verificar que el plan de Vimeo permita restringir el
embed por dominio y añadir el dominio de cada institución. Sin eso, quien conozca el id
reproduce el video — y con la opción A eso es toda la protección que hay.

## 2026-09-18 — La navegación del staff pasa a una columna lateral

**Decisión**: el área de staff y la de admin usan `SideNav`. **Revierte la decisión escrita en
`AppHeader.tsx:4-7`** («a calm bar and nothing else — no sidebar, no hamburger»).

**Por qué aquella era correcta**: con cuatro destinos una barra superior es toda la
navegación, refluye a 320 px con solo `wrap`, y no necesita JavaScript, así que no se puede
romper. Sigue siendo verdad hoy: `staff-nav.ts` tiene cuatro entradas.

**Por qué cambia igual**: `app/(staff)/layout.tsx:2` ya nombra aliados, cartera e inclusión.
Con siete destinos más notificaciones y cerrar sesión, la barra se parte en dos líneas y deja
de ser una barra. La decisión se toma ahora para no rehacer cada pantalla cuando entre el
quinto.

**Lo que costaba y se paga**: en el teléfono la navegación queda detrás de un botón, que es
peor que verla. El cajón es `@radix-ui/react-dialog` (desde el 5/12, el `Sheet` de Fluxus sobre un
`<dialog>` nativo) y no uno escrito a mano, para no perder
lo que el patrón APG exige —foco atrapado, `Escape` cierra, el foco vuelve al disparador—, y
en escritorio la columna sigue siendo CSS sin JavaScript. `usePathname` ya obligaba a que la
navegación fuera cliente antes de este cambio.

**Consecuencia**: `AppHeader` queda **retirado**, no borrado (`DESIGN.md` §Reglas de proceso).
`lib/nav/staff-nav.ts` renombra su tipo `NavItem` a `NavDestination`, porque el componente que
lo pinta se llama `NavItem` y un archivo no podía usar los dos. `Page` pasa de `max-w-5xl` a
`max-w-content` (72rem): con la navegación al lado, el marco estrecho dejaba un pasillo vacío.

## 2026-09-19 — Un vídeo sin subtítulos ni transcripción avisa, pero no impide publicar

**Decisión** (Jhonny): `video-needs-captions` y `audio-needs-captions` pasan de **error** a
**aviso** en `packages/domain/src/publish-validation.ts`. Un tema con un vídeo sin subtítulos
revisados ni transcripción se puede publicar. La regla sigue corriendo y sigue diciendo qué
falta; la tarjeta del vídeo en el editor lo enseña («Sin subtítulos ni transcripción») y el
diálogo de publicar lo cuenta («con 1 aviso que no impide publicar»).

**Lo que cuesta, dicho claro**: es la única regla de accesibilidad del contrato que no
bloquea. WCAG 2.2 exige subtítulos para vídeo pregrabado en el nivel A (1.2.2), y un
estudiante que no oye no puede seguir ese tema hasta que alguien pegue la transcripción. El
gate de accesibilidad del CI (pa11y) mira la interfaz, no el contenido, así que esto no lo
detiene nada. La decisión del 18/9 («nada publica sin cumplirlas») queda revocada para esta
regla y solo para esta.

**Cómo se arregla un vídeo**: desde el engranaje de su bloque en el editor, que abre un
diálogo con la transcripción y la casilla «vi los subtítulos». La tarjeta «Videos y audios de
este tema» desaparece: la persona arregla el vídeo donde lo está mirando.

## 2026-09-19 — El editor de contenido es propio: bloques, sin `contenteditable`

**Decisión**: el área de edición de un tema es una lista de bloques —texto, sección, lista,
cita, vídeo, imagen, fórmula, tabla, código, separador— y cada bloque de texto es un campo
nativo (`<textarea>`, `<input>`) que crece con lo escrito. Sin `contenteditable`, sin Tiptap,
sin dependencias nuevas. `features/content/editor/blocks.ts` y `BlockEditor.tsx`.

**Se descartó Tiptap el mismo día**, tras tenerlo montado: Jhonny quiere el editor propio.
Un WYSIWYG escrito desde cero —selección, deshacer, pegado, IME, lector de pantalla, cada
navegador— es lo que ProseMirror tardó años en hacer bien y no se puede entregar con calidad;
un editor de bloques sobre controles nativos sí, porque todo eso lo pone el navegador.

**Se guarda Markdown**, como siempre. Y se **recorta, no se reconstruye**: `remark-parse` —el
del render— dice dónde empieza y acaba cada bloque, y el texto del bloque es ese trozo del
original. Abrir y cerrar sin tocar nada devuelve el Markdown byte a byte (probado). Negrita,
cursiva, enlace, otro idioma y fórmula en línea siguen siendo Markdown dentro del bloque, con
botones que lo escriben sobre lo seleccionado; quien lo sabe puede escribirlo a mano.

**Qué aporta que el textarea único no**: pegar la dirección de un vídeo de Vimeo en un
texto vacío lo convierte en bloque de vídeo, con el reproductor y su estado («impide
publicar») dentro; Intro abre un bloque, Retroceso en uno vacío lo quita, las flechas lo
mueven; una lista continúa su marcador al pulsar Intro; el aviso lleva al bloque; secciones,
vídeos, imágenes, fórmulas y tablas sin saber su sintaxis.

**Qué no hace, a propósito**: pintar la negrita como negrita dentro del campo (es un
`textarea`; la vista previa la pinta), subrayado y colores (el Markdown no los tiene), `h1`
(es el título del tema), y anidar listas desde botones (se escribe con sangría; se conserva).

**Consecuencia**: las siete dependencias `@tiptap/*` que estaban instaladas y sin usar
sobran. `plan/07-contenido-y-migracion.md:28` y `routes.md:49` quedan corregidos. El panel de
avisos sigue viniendo del servidor sobre lo guardado (una sola verdad).

## 2026-09-19 — El manual de marca entra al producto donde se puede ver, y solo ahí

**Decisión** (Jhonny, 19/9): el acento del tema claro pasa a ser el Azul Principal del manual,
`#0047BA`, y con él se mueven `text.link`, `status.info` y `focus.ring` (`#0D2E6E`, el Azul
Oscuro); el lienzo pasa al Gris Claro `#F3F5F8`. Sustituye al `#123B7A` del 18/9. El tema
oscuro **no** adopta el hex del manual, la tipografía **sigue siendo Atkinson** (17/9) y el
amarillo entra solo como `brand.yellow` decorativo.

**Razón**: `#0047BA` pasa AA sobre blanco con 8.04:1, pero sobre el lienzo oscuro da 2.33:1;
copiar el hex al tema oscuro sería cumplir el PDF y romper el producto. `#8FB6F0` es el mismo
tono a otra luminosidad, que es como un azul de marca vive en oscuro. El amarillo da 1.64
sobre blanco: no puede ser texto, icono ni anillo de foco, y como botón dentro de la app se
leería como aviso porque `warning.muted` y `surface.note` ya son de esa familia. El rojo del
manual (`#D72638`) sobre `error.muted` daría 4.20 y fallaría el contrato; el `#BE1D1D` se queda.

**Corrección propia**: en la propuesta inicial se dijo que el anillo de foco «sería invisible
sobre los botones primarios» y que debía pasar al amarillo. Falso en los dos puntos: el anillo
lleva `outline-offset: 3px` y va sobre la superficie, no sobre el botón (por eso el contrato
mide anillo / superficies, `contract/pairs.ts`), y el amarillo fallaba los cuatro pares.

**Contrato**: 36 pares × 2 temas, 0 fallos; holgura mínima +0.53 en claro, +1.22 en oscuro.
Detalle en `reference/03-ui/tokens.md` § Marca.

## 2026-09-19 — La portada `/` es pública y no promete nada que no exista

**Decisión** (Jhonny, 19/9): `/` deja de redirigir a nadie. Con o sin sesión muestra la web
pública de la marca (`features/marketing/landing.tsx`); con sesión el botón de la cabecera
dice «Ingresar» y lleva a `/ingresar`, la ruta nueva que elige el área por rol
(`lib/authz/home.ts`) y que es el destino por defecto tras iniciar sesión (`HOME_AFTER_LOGIN`).
Programas con textos fijos por ahora (una tarjeta: bachillerato acelerado); CTA principal
«Escríbenos por WhatsApp» (`Institution.supportPhone`; si no hay, `mailto:` al
`supportEmail`), «Iniciar sesión» secundario en la cabecera.

**Razón**: no hay auto-registro (routes.md), así que un «Regístrate» sería mentira; la
matrícula empieza con una conversación y la portada lo dice. Las cifras del mockup del manual
(«+10.000 estudiantes») no están porque no las tenemos. Lo que la portada promete —cohortes,
vídeo con transcripción, evaluaciones con retroalimentación, ajustes de lectura, WCAG 2.2 AA
en CI— es lo que la plataforma hace. El contacto sale de la institución, no de variables de
entorno; para eso `institution-cache` lee también `dataPolicyUrl` (pie de página, Ley 1581).

**Pendiente**: el logo (hoy el nombre va como texto en el color del acento) y los programas
reales desde la base cuando haya más de uno con descripción.

## 2026-09-19 — La portada toma la composición del mockup, no su modelo de negocio

**Decisión** (Jhonny, 19/9): la web pública se construye sobre la referencia visual
`docs/brand/landing-reference.png` (hero editorial con la persona sobre las formas de marca,
barra flotante bajo el hero, tarjetas compactas de programa, panel editorial, tres pasos,
banner azul, CTA final con foto, pie pequeño), con el producto real dentro: cohortes, contacto
por WhatsApp o correo, sin registro. Fuera hasta que existan: cifras de impacto, testimonios,
instituciones o partners, buscador, "Para empresas", "Crear cuenta". Fotografías: solo las que
entregue el cliente (`features/marketing/media.ts`); mientras tanto, huecos con aspecto fijo.

**Razón**: el mockup es un marketplace de cursos con auto-registro y cifras que no tenemos;
copiar su estructura dejaría cinco secciones en estado vacío el día del lanzamiento y un paso
1 ("Crea tu cuenta, es gratis") que no es verdad. La composición sí vale: es el manual.

**Lo que no entra del prompt que acompañaba al mockup**: Lexend (Atkinson se queda, 17/9); su
paleta (`#0053A6`, grises _slate_ de Tailwind: cuarto azul de marca y grises genéricos, contra
`tokens.md`); su árbol de componentes (`components/home`), que choca con el diseño atómico y
`lint:arch`; los assets `ce-*.svg`, que no existen. Se adopta: el contrato de imágenes, la capa
de datos, la fidelidad con excepciones documentadas, y el resto de sus reglas de accesibilidad
y rendimiento, que ya eran las del repo.

**Desviaciones respecto a la referencia, y por qué**: la barra flotante lleva hechos y no
cifras (no hay cifras); un solo programa en una rejilla de cuatro (es lo que hay; la rejilla no
cambia cuando haya más); las anclas de la cabecera se ocultan en el teléfono en vez de un cajón
(cuatro anclas no justifican JavaScript); siempre en claro (`theme-light-scope`), porque la
web pública es blanca por manual y la foto manda.

## 2026-09-19 — La web pública tiene piel propia y no sigue el sistema al pie de la letra

**Decisión** (Jhonny, 19/9): la portada es la presentación ante un posible alumno y se diseña
para eso, con estilos propios: `features/marketing/site.css` bajo `.site` (paleta del manual,
Lexend 400/500/700 vía `next/font/google`, escala de marketing —hero hasta 72 px—, radios de
10/14/24, sombras difusas, botones propios), formas de marca en tres piezas SVG, chips con
hechos sobre la foto del hero, sección de preguntas frecuentes, botón flotante con la
invitación a escribir y aparición discreta al hacer scroll. El producto no cambia: Atkinson y
sus tokens siguen intactos; `Button` pierde la variante `brand` y el plugin `type-hero` /
`type-site-heading`, que solo existían para la portada anterior.

**Lo que se conserva del sistema**: contraste AA (medidos en `site.css`), el `:focus-visible`
global (`theme-light-scope` fija `--focus-ring`), objetivos de 44 px, HTML semántico, sin
registro, sin cifras, sin testimonios ni partners, fotos por contrato (`media.ts`).

**Preguntas frecuentes**: redactadas a partir de validaya.com/preguntas-frecuentes con
nuestras palabras (Decreto 3011, cohortes cada seis meses, 16 años al graduarse, 5.º de
primaria, 100 % virtual, ICFES no requerido, diploma físico). El precio se remite al contacto:
la web muestra «$ 90.000» tachando «$ 120.000» sin decir a qué corresponde, y no se afirma lo
que no se entiende. Los nombres de las entidades aliadas de Valida YA no se citan.

**Detalle técnico que costó**: el tema de colores de Tailwind está sobrescrito por los tokens,
así que `text-white` y `bg-white` no existen; la piel usa `.site-on-dark` y `bg-[#fff]`. Y
`hidden` no puede ir en un `.site-btn`: site.css fija `display` después de las utilidades.

## 2026-09-19 — El panel toma la composición del mockup administrativo, sin su producto

**Decisión** (Jhonny, 19/9): del mockup de panel (referencia: marketplace multi-institución)
se adopta lo que mejora la operación y cabe en el sistema que ya existe: migas y descripción
bajo el título; fila de indicadores **con el número actual y nada más** (sin «+12 % vs. mes
anterior» hasta que AuditLog tenga histórico); filtros con chips de lo aplicado y «Limpiar
filtros» (todo enlaces: la URL sigue siendo el estado); tabla con selección múltiple y acción
en lote, menú de acciones por fila, orden y tamaño de página en la URL, paginación numerada;
carril lateral en pantallas anchas (`xl`) con lo urgente (invitaciones que vencen en 7 días) y
lo reciente (AuditLog, sin `pii_read`, que taparía todo); avatar de iniciales, nunca fotos.
Piloto en `/personas`; se extiende a Cohortes y Contenido con las mismas piezas
(`molecules/breadcrumb`, `stat-card`, `filter-chips`, `row-selection`; `Page wide`;
`DataTable` con cabeceras nodo y columnas estrechas).

**No se adopta**: instituciones/convenios/solicitudes/roles y permisos (no existen en el
dominio: un tenant por institución), el anillo de distribución por rol (cuatro números que
ya están en la tabla), la tarjeta de ayuda (ya hay ayuda contextual flotante), filas de ocho
con foto (nuestras filas de 48 px caben veinte), el buscador global ⌘K (encargo aparte: hace
falta un endpoint que busque personas y cohortes a la vez).

**Razón**: la composición del mockup es la nuestra del 18/9 con más oficio; el producto que
describe no es el nuestro. Copiar la estructura de un marketplace en un tenant de cohortes
daría secciones vacías y un «Estado» de cuenta que no tenemos (lo que hay es invitación y
membresías).

## 2026-09-17 — El editor de contenido no usa CodeMirror

**Decisión**: el área de edición es un `<textarea>`. **Se descarta CodeMirror 6**, que el
plan nombraba (`plan/07-contenido-y-migracion.md:28`).

**Qué habría aportado**: resaltado de sintaxis del Markdown, autocompletado de directivas
(`::video{asset=…}`), numeración de líneas y salto directo a una línea desde el panel de
avisos.

**Por qué no compensa**: de esas cuatro, la que de verdad sirve —saltar a la línea del
aviso— ya funciona con `<textarea>`, moviendo el cursor y seleccionando esa línea. Las otras
tres son comodidad de programador, y quien escribe estos temas no lo es. A cambio entraban
seis paquetes, un componente que solo corre en el cliente, y trabajo de accesibilidad que un
`<textarea>` da gratis: CodeMirror captura el `Tab` y hay que devolverlo con `Escape` y
documentarlo en pantalla, que es exactamente el tipo de instrucción que nadie lee.

**Consecuencia**: `plan/07-contenido-y-migracion.md:28` queda corregido. Si algún día el
Markdown de los temas se vuelve lo bastante denso como para necesitar resaltado, esto se
revisa; hoy no lo es.

## 2026-09-17 — Una evaluación sin preguntas no se publica

**Decisión**: `validateAssessmentForPublish` rechaza `questions: []` con la regla
`questions-required`.

**Por qué**: una evaluación vacía pasaba todas las demás reglas —nada que duplicar, ninguna
clave que falte, ningún punto que no cuadre— y habría llegado a una cohorte como un examen en
blanco que califica 0/0. Lo encontré ejecutando el validador, no leyéndolo.

**Consecuencia**: es la primera regla de publicación que no viene de
`contenido-y-evaluaciones.md`. Queda anotada como tal en el código.

## 2026-09-18 — No se importa nada de LearnDash: todo el contenido es nuevo

**Decisión**: el programa se escribe desde cero en la plataforma. **No hay migración de
contenido desde LearnDash.**

**Qué deja de existir del plan**:

| Paso                                                                                                  | Estado                                                                                                    |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `07-contenido-y-migracion.md` §7 — importador de LearnDash                                            | **Cancelado**                                                                                             |
| §8 — OCR de las imágenes de página del contenido migrado                                              | **Cancelado**: no hay imágenes de página que transcribir                                                  |
| §9 — `/contenido/legado`                                                                              | **Cancelado tal cual**: era la pantalla de las versiones con excepción de legado, y no va a haber ninguna |
| Decisión 6 del contrato ("nadie revisa subtítulos por ahora", los 130 videos publican bajo excepción) | **Sin efecto**: no hay 130 videos migrados                                                                |

**Qué gana el producto**: la excepción de legado existía para dejar publicar contenido que no
cumplía las reglas de accesibilidad porque ya existía. Sin migración, **ningún tema publica
sin cumplirlas**. Es una plataforma más estricta desde el primer día, y sin deuda que
convertir.

**Qué cuesta**: los 110 temas y las 7 evaluaciones hay que escribirlos. La plataforma no
puede lanzar con contenido que no tiene, y eso es trabajo de autoría, no de desarrollo. El
calendario de la fase 3 deja de estar limitado por el importador y pasa a estarlo por quien
escriba.

**Consecuencia inmediata, y era un agujero**: hasta hoy **no existía ninguna forma de crear
un tema ni una evaluación** — iban a entrar los 110 de golpe por el importador. Añadidos
`POST /api/content/lessons` y `POST /api/content/assessments`, con sus formularios.

**Lo que quedó sin tocar ese día**: los campos `legacyException`, `convertUntil` y
`MediaAsset.legacy` del schema, y las ramas de código que los miran. Se decidió aparte, el
mismo 18/9 — ver la entrada siguiente.

## 2026-09-18 — Se retira la excepción de legado del código y del schema

**Decisión** (Jhonny, sobre la pregunta que dejó abierta la entrada anterior): se quitan las
dos cosas, código **y** schema. La válvula que permitía publicar contenido que no cumple no
se conserva "por si acaso".

**Razón**: una excepción que nadie puede crear no es una válvula, es una rama muerta que hay
que seguir leyendo, probando y explicando en cada revisión. El importador era el único
servicio autorizado a escribir esos campos y no existe. Si algún día entra contenido de
otro sitio, la decisión de cómo dejarlo pasar se toma entonces, con ese contenido delante;
hoy solo sostiene reglas de validación con dos caminos donde debería haber uno.

**Qué se fue**:

| Dónde                                          | Qué                                                                                                                                                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/domain/src/publish-validation.ts`    | `legacyException` sale de `ValidateLessonInput` y de todo el hilo. `video-needs-captions`, `audio-needs-captions`, `pdf-needs-text-alternative` y el `alt` de imagen pasan a `severity: 'error'` **siempre**: ya no hay entrada que los degrade a aviso |
| `packages/domain/src/lesson-completion.ts`     | `LessonForm` queda en `VIDEO \| MARKDOWN \| SUBMISSION`. `LEGACY` no tiene forma de existir                                                                                                                                                             |
| `packages/domain/src/metrics.ts`               | `legacyStatus` borrado                                                                                                                                                                                                                                  |
| `packages/types/src/content.ts`, `catalogs.ts` | `LessonAssetInfo.legacy`; `lesson_version` audita solo `published`; salen los tipos de aviso `convert_until_soon` y `accessible_ready`                                                                                                                  |
| `prisma/schema.prisma`                         | `LessonVersion.legacyException`, `LessonVersion.convertUntil`, `MediaAsset.legacy`. Los dos índices que los incluían se reducen a `[institutionId, status]` y `[institutionId, kind]`                                                                   |
| `apps/web`                                     | Las referencias en `lessons.service.ts`, la pantalla de contenido, el editor, la ruta de publicación y los mensajes                                                                                                                                     |

**Lo que NO se fue, y por qué**: el token `status.legacy` del sistema de diseño. Está en el
contrato de contraste (`packages/design-tokens/src/contract/pairs.ts`) y en la prueba que lo
verifica; quitarlo es una decisión de diseño, no de dominio, y hoy no cuesta nada tenerlo.
Queda sin consumidor y anotado como tal en `reference/03-ui/tokens.md`.

**La migración**: `prisma/migrations/20260918000000_drop_legacy_exception/`. Escrita, **no
aplicada**. La aplica CI contra remoto, como todas. No se pierde ningún dato: esas columnas
nunca se escribieron desde la aplicación.

**Lo que esto le hace a los documentos**: las entradas del 14/9 sobre los dos caminos y sobre
el progreso del legado quedan como registro de por qué existió aquello, no como descripción
del sistema. Lo mismo en `reference/`, donde lo retirado va tachado y fechado en vez de
borrado.

## 2026-09-19 — Fase 4: entregas e intentos, las decisiones que el plan no cerraba

**Contexto**: el mandato del 19/9 fue «continúa todo lo que está en el roadmap; audita al
final de cada fase y continúa». Al construir §2b (evidencia y entrega), §3 (intentos) y §4
(cola de entregas) de `plan/08` aparecieron huecos que el plan deja abiertos. Se decidió
así, y se cambia si Jhonny dice otra cosa:

1. **Una fila de `Submission` por (matrícula, tema); el reenvío la reescribe.** El schema
   no impide varias filas, pero «una por tema; reenvío tras RETURNED» (`endpoints.md:41`) se
   lee mejor como una sola. El comentario de la devolución anterior se conserva hasta la
   siguiente revisión, para que el revisor vea qué pidió. El rastro completo está en
   `LearningEvent lesson.submission.sent` y en `AuditLog submission.approved|returned`.
2. **La cola de entregas no tiene endpoint de detalle: la página es el detalle**
   (`/cohortes/[id]/actividades?entrega=<id>`). Así la notificación `submission_received`
   enlaza a una entrega concreta y todo llega en una petición, con la URL firmada del
   archivo generada en el servidor.
3. **`FULL_AFTER_DUE` sin `dueAt` se comporta como `FULL_AFTER_GRADED`.** No hay un
   «después de la fecha límite» que esperar; esperar para siempre sería no enseñar nunca.
4. **La revisión completa enseña, por pregunta, si fue correcta, los puntos y el
   `feedback` de la clave —no la respuesta correcta**. `answerKey` no sale del servicio en
   ningún caso (`attempt.service.ts` es el único que la lee, y solo al calificar). Si el
   equipo pedagógico quiere mostrar la opción correcta, es una decisión aparte que hay
   que tomar sabiendo que reduce la reutilización de las preguntas entre intentos.
5. **Un intento vencido se cierra en el primer request que lo encuentra** (pantalla
   previa, autosave, entrega o resultados), no solo en el job diario: con respuestas se
   califica; sin ninguna queda `EXPIRED` sin calificar (no cuenta como aprobado ni
   reprobado, pero sí gasta el intento). El job de la Fase 5 hará lo mismo con los que
   nadie vuelva a abrir.
6. **Empezar es idempotente**: si hay un intento `IN_PROGRESS`, «Empezar» lo devuelve en
   vez de crear otro. Un doble clic no gasta dos intentos.
7. **La fecha límite bloquea empezar** (`PAST_DUE`), no solo acorta el plazo: empezar un
   intento cuyo `deadlineAt` ya pasó sería crearlo vencido.
8. **El área del estudiante se guarda por identidad, no por capacidad**
   (`requireStudentSession`): un estudiante sin matrícula no tiene capacidad ninguna, y
   `requireCapability('lesson.read')` lo metía en un bucle `/ingresar` ↔ `/aprender`. El
   mensaje «todavía no estás matriculado» existe justo para él.
9. ~~**El estudiante tiene cabecera propia** (`StudentHeader`)~~ — revertido el 20/9 por
   Jhonny: el estudiante usa la **misma barra lateral** que el staff (`SideNav` con
   `sections`, `homeHref` y `notificationsHref`). Una sola navegación que aprender. Su
   centro de notificaciones sigue en `/aprender/notificaciones`.

## 2026-09-19 — Fase 4 (2): ajustes, avance, sesiones, constancias, biblioteca

Continuación de la entrada anterior, con lo que el plan dejaba abierto en §5–§8 y en las
pantallas del estudiante:

1. **El PDF de la constancia es la página pública impresa** (`/certificado/[code]` con
   `print:hidden` en lo que no es la constancia). El plan pedía `@react-pdf/renderer`;
   no está en `package.json` (protegido) y una dependencia de ese tamaño para una hoja que
   cualquier celular imprime a PDF desde el navegador no se justifica hoy. Si el cliente
   quiere un PDF con firma y marca de agua, se añade entonces.
2. **Un módulo está completo cuando, mirado solo, cumple la regla de finalización del
   programa** (`isEnrollmentCompleted({ modules: [m] })`): todos sus temas completados y
   sus evaluaciones `SUBJECT`/`FINAL` aprobadas. Los módulos sin nada asignado en la cohorte
   no cuentan ni bloquean. La constancia de programa exige además las evaluaciones sin
   módulo (las finales).
3. **La emisión corre al abrir «Constancias»** además del job diario (que es de la Fase 5):
   idempotente por los índices únicos. Cuando el job exista, la pantalla deja de emitir.
4. **El límite de peticiones de la verificación pública es en memoria y por instancia**
   (`lib/http/rate-limit.ts`, 30/min por IP). Vale contra un barrido desde una IP; no
   contra uno distribuido. Está escrito en el archivo para que nadie lo crea más de lo que es.
5. **La biblioteca solo lista recursos de temas habilitados por la secuencia**: no es una
   puerta lateral al contenido que la progresión lineal todavía no abrió. Imágenes fuera
   (son parte del tema); documentos y audios con URL firmada de diez minutos; grabaciones
   de sesiones en vivo por enlace a Vimeo.
6. **`progress.override` cambia de URL**: `POST /api/cohorts/enrollments/[e]/lessons/[a]/complete`
   en vez de `…/progress/[progressId]/complete`, porque la fila de progreso no existe hasta
   que el estudiante abre el tema. Tachado y anotado en `endpoints.md`.
7. **`/cohortes/[id]/avance` y `/aliado` son la misma vista** (`CohortProgressView`) con
   los mismos números: la única diferencia es que el aliado no tiene enlaces a personas.
   `progress.read.cohort` se comprueba contra la cohorte (`lib/authz/cohort-scope.ts`): el
   contacto de un aliado solo ve las cohortes con su `partnerId`.
8. **El detalle de matrícula muestra los ajustes solo a quien tiene `accommodation.manage`**;
   operación no ve ni siquiera que existen («no segrega», ajustes-razonables.md). El
   reporte de inclusión cuenta y no nombra.
9. **Las preferencias de lectura viven en `localStorage`** (tamaño, espaciado, ancho): son
   del navegador de la persona, no un dato del estudiante, y no viajan al servidor.
10. **Leer la transcripción hasta el final completa un tema de video** igual que verlo
    (`transcriptReadToEnd`, que `lesson-completion.ts` ya contemplaba): el panel de
    transcripción avisa por un evento del DOM y el registrador de evidencia lo manda.
11. **`PARTNER_CONTACT` tiene área propia** (`/aliado`) y `/ingresar` lo manda ahí; antes
    caía en `/sin-acceso`.

## 2026-09-19 — Fase 5 (cartera): lo que el plan dejaba abierto

1. **El acuerdo de pago no tiene endpoint `confirm`**: `PaymentAgreement` no tiene estado
   borrador, así que la vista previa (`POST /api/billing/agreements/preview`) se calcula
   en memoria sin escribir, y la firma (`POST /api/billing/agreements`) es una sola
   transacción serializable. Los pagos sí son dos filas de estado (`confirmedAt` nulo →
   confirmado), y por eso su `confirm` existe tal cual el plan.
2. **Descartar un pago registrado y no confirmado lo anula** («Descartado antes de
   confirmar»): un registro huérfano no se borra, se anula, como cualquier otro.
3. **El monto del webhook tiene que ser exactamente lo pendiente de la cuota** para
   confirmarse solo; si no, se registra sin confirmar y se avisa a operación
   (`payment_failed` «monto distinto»). Un pago parcial por pasarela no existe: el checkout
   siempre pide lo pendiente.
4. **`WOMPI_INTEGRITY_SECRET` es una variable nueva** (además de las tres del `.env.example`):
   la firma del checkout usa el secreto de integridad, no el de eventos. Sin las llaves,
   «Pagar en línea» no aparece y queda «Datos para transferencia».
5. **La conciliación del job confirma solo lo que cuadra** (transacción `APPROVED`, monto
   igual al registrado e igual a lo pendiente); lo demás lo mira una persona.
6. **`requireAgreementForNextCohort` avisa, no bloquea**: `enrollPerson` devuelve
   `warning` y la pantalla lo enseña junto al éxito. La política es de la cartera; el
   acceso no se toca.
7. **Los recordatorios de cuota vencida van una vez al día por cuota** (`dedupeKey` cuota
   - día) y solo con `notifyPayerOnOverdue`; el correo solo si hay `RESEND_API_KEY`.
8. **El job acepta `GET` y `POST`** con `Authorization: Bearer CRON_SECRET`: Vercel Cron
   llama con `GET`. El `vercel.json` con el `crons` lo añade Jhonny (el deploy es suyo).
9. **El plan de un menor con pagador `PERSON` queda sin pagador si no se indica el
   acudiente**: no se adivina. Se edita después; hasta entonces no recibe avisos.
10. **Los recordatorios de sesión en vivo son «en las próximas 24 h»**, no 24 h y 1 h
    exactas: un job diario no puede prometer la hora. Si hace falta el aviso de 1 h,
    es un cron horario aparte.

## 2026-09-19 — Fase 6: lo que se endureció desde aquí y lo que queda en manos de Jhonny

1. **La pantalla de error genérica enseña el `digest` de Next como código de soporte**
   (`app/error.tsx`): es el mismo identificador que llega a Sentry y a los logs, y no hace
   falta un `requestId` aparte en el cliente. `global-error.tsx` va sin estilos: la CSP
   bloquea `style` y ahí no hay `globals.css`.
2. **Las tablas append-only se protegen dos veces**: el rol `app_writer` sin
   `UPDATE`/`DELETE` sobre `LearningEvent` y `AuditLog`, y un trigger que rechaza ambas
   operaciones a cualquiera que no sea `postgres`
   (`prisma/migrations/20260919000000_app_writer_role`). La migración la aplica Jhonny a
   mano en Supabase y cambia el `DATABASE_URL` de la app al rol nuevo; Prisma Migrate sigue
   como `postgres`.
3. **Anonimizar conserva la fila y sus registros**: matrículas, progreso, intentos, notas,
   cartera y auditoría son de la institución y ya no identifican a nadie sin los campos
   borrados. Se borra el usuario de Auth después de la base; si ese paso falla queda un
   usuario sin persona, inofensivo, y se registra para repetir. Pide motivo y confirmación
   escrita; `institution.manage`.
4. **El e2e público corre sin semilla** (`public.spec.ts`: portada, login, constancia,
   404, con axe y en los tres proyectos); el vertical slice con sesión queda escrito como
   pendiente hasta que el CI tenga credenciales de staging.
5. **Sentry, Vercel Analytics, k6, `EXPLAIN ANALYZE`, backups, rotación, corte y
   capacitación** no se pueden hacer desde aquí: quedan como runbooks
   (`docs/runbooks/*.md`, `docs/onboarding-institucion.md`, `docs/manuales/*.md`) con los
   pasos y tablas de tiempos vacías para el ensayo.

## 2026-09-20 — Fase A de la redefinición: el examen es del tema y la matrícula tiene grado de entrada

Origen: reunión con Valida YA del 20/9 (`docs/plan-redefinicion-2009.md`). Cada tema lleva
información, actividad y **examen**; y el bachillerato se vende por grado de entrada (10, 8 o
6 módulos). Se cambió el mínimo de esquema que lo permite, sin tocar el modelo de programas.

1. **Un examen puede ser de un tema** (`Assessment.lessonId String?`): con valor, la ruta del
   estudiante lo pone justo después de ese tema; sin valor, al final del módulo, como hasta
   ahora. El tema tiene que ser del mismo módulo (`createAssessment` lo comprueba). No se
   creó un tipo nuevo de evaluación ni se movió el examen dentro del contenido del tema: un
   examen sigue siendo una `Assessment` con versiones, clave e intentos, y así no se toca el
   motor de intentos ni las notas.
2. **`Assessment.position` ordena solo entre iguales**: entre los exámenes de un mismo tema
   o entre las evaluaciones de módulo. El sitio respecto a los temas lo decide `lessonId`
   (`features/learn/server/outline.ts#sortItems`). Con progresión `LINEAR` el examen del
   tema 1 bloquea el tema 2, que es lo que pidió el cliente.
3. **El grado de entrada es de la matrícula, no de la cohorte ni del programa**
   (`Enrollment.startsAtModule Int?`): una misma cohorte admite a quien entra en el módulo
   1 y a quien entra en el 5. `openCohort` sigue asignando todo el programa a la cohorte; la
   matrícula es la que oculta los módulos anteriores al estudiante, los deja fuera de su
   avance, de las constancias y del «asignado» del avance de cohorte. Nulo = todo el
   programa. Se fija al matricular y no se edita después (si hace falta, es una decisión
   aparte).
4. **No se modela la «venta por grado» como programas distintos**: los tres precios (10, 8,
   6 módulos) son un mismo programa con distinto `startsAtModule`. El precio queda en el plan
   de pagos, como ya estaba.
5. **La UI y las URL hablan como el cliente; el código no cambia** (Jhonny, 20/9: «renombrar
   y reorganizar lo necesario acomodándonos a su esquema», alcance «textos + URL»). En
   pantalla: «examen» en vez de «evaluación» (tipos **Diagnóstico**, **Parcial**, **Final**;
   «parcial» porque es el que suma a la nota de la asignatura, y es la palabra del colegio) y
   «actividad» en vez de «entrega» (el verbo «entregar» se queda). URL: `/contenido/examenes`,
   `/aprender/examen/…`, `/cohortes/[id]/actividades`, con redirección 308 de las viejas en
   `next.config.ts` porque ya salieron enlaces por correo y notificación. `Assessment`,
   `Submission`, las capacidades y las rutas de API siguen igual: renombrar modelos con
   datos es una migración sin beneficio para nadie que no lea el código. «Última actividad»
   del avance pasa a «Última conexión» para no chocar con la palabra nueva.

## 2026-09-23 — El administrador construye la misma ruta que recorre el estudiante

Origen: revisión UX del 23/9 sobre el recorrido de crear un tema con examen (cinco CRUDs y
las relaciones en la cabeza). Se adopta el principio y su primera pieza.

1. **El constructor del programa** (`/contenido/programas/[programId]`) es la pantalla de
   producción académica: enseña módulo → tema → sus exámenes → siguiente tema con **la
   misma función** que ordena la ruta del estudiante (`outline.ts#sortItems`, ahora
   genérica). Si el admin ve otra cosa que el estudiante, es un bug, no un diseño.
2. **No se pregunta lo que el contexto ya sabe.** Desde el constructor, un tema nace con
   título, asignatura (prellenada con la más usada en el módulo) y «¿cómo completa el
   estudiante este tema?»; un examen, con título y tipo. Programa, módulo y tema se
   enseñan, no se piden. Las páginas `/temas/nuevo` y `/examenes/nuevo` siguen para quien
   llega desde las listas.
3. **«¿Cómo se completa?» tiene dos respuestas, no cuatro**: «al revisar el contenido» o
   «con una actividad aprobada» (las dos formas de `lesson-completion.ts`). El examen no es
   una forma de completar el tema: es el paso siguiente de la unidad (aprende → practica →
   demuestra) y se añade como tal. No se crea un cuarto estado en el motor.
4. Lo que viene detrás, en este orden: ~~actualizaciones de contenido a cohortes abiertas +
   revisión antes de abrir~~ (hecho, abajo); ~~«preparación» visible en los editores~~
   (hecho, abajo); ~~la actividad como sección propia del tema (esquema, con
   confirmación)~~ (hecho, abajo); ~~resumen de cohorte y matrícula en hoja~~ (hecho, abajo).

## 2026-09-23 — Abrir una cohorte se revisa antes, y el contenido nuevo llega después

Origen: segunda pieza de la revisión UX del 23/9. Hasta hoy, abrir con piezas sin publicar
era un 409 seco, y una cohorte abierta se quedaba con la foto del día de apertura para
siempre.

1. **Abrir enseña primero lo que va a pasar.** La hoja de apertura lista qué se asigna
   (temas y exámenes publicados), quién entra (matrículas) y qué se queda fuera (piezas sin
   versión publicada), con el mismo cálculo que ejecuta la apertura. Si hay faltantes, la
   persona elige: volver al constructor a publicar, o **abrir sin lo pendiente**. La opción
   es explícita (`skipUnpublished`) y queda auditada con el número de piezas saltadas; el
   comportamiento por defecto sigue siendo rechazar. Sin nada publicado no se abre.
2. **Lo que se publica después se ofrece a la cohorte, no se cuela.** Una cohorte abierta
   muestra «Actualizaciones del programa» con las piezas publicadas que aún no tiene, y el
   admin las añade una a una o todas. Añadir crea la asignación con la versión publicada
   vigente y disponible desde ese momento; el estudiante la ve en su sitio de la ruta
   (`sortItems`, la misma función del constructor). Nada se asigna solo: la cohorte es de
   quien la opera.
3. **Pieza nueva ≠ versión nueva.** Las actualizaciones son solo piezas que la cohorte no
   tiene. Cambiar la versión de algo ya asignado sigue siendo la decisión de
   `PATCH /api/cohorts/assignments/[id]` (con `invalidatesProgress`), porque ahí sí hay
   avance de estudiantes en juego.

## 2026-09-23 — El editor dice dónde está la pieza, qué le falta y a quién le llega

Origen: tercera pieza de la revisión UX del 23/9.

1. **«Preparación» arriba del editor, no un semáforo.** Un tema y un examen enseñan una
   rejilla de comprobaciones —en la ruta, contenido, vídeos, duración, examen del tema,
   publicación; en el examen: preguntas, avisos, reglas del intento, publicación— cada una
   con icono y palabra, y con enlace cuando hay sitio adonde ir (el constructor). Lo que la
   base sabe viene del servidor; lo que cambia mientras se escribe se lee del editor. No
   bloquea nada: publicar sigue bloqueado solo por los errores de validación.
2. **Publicar no mueve a nadie de versión.** Los diálogos de publicar decían lo contrario y
   era falso: las cohortes siguen con la versión asignada hasta que se cambie desde la
   cohorte (`PATCH /api/cohorts/assignments/[id]`). Lo que publicar abre es que las
   cohortes abiertas sin la pieza puedan añadirla, y el diálogo las nombra por código.

## 2026-09-23 — La actividad es una sección del tema, y vive en el tema

Origen: cuarta pieza de la revisión UX del 23/9. Esquema elegido por Jhonny entre tres.

1. **Instrucciones y «qué entrega» van en `Lesson`, no en `LessonVersion`.** Se corrigen en
   caliente y las cohortes abiertas las ven al momento. Es la excepción consciente a «lo que
   estudia una cohorte está congelado»: una instrucción mal escrita se arregla hoy, no en
   la próxima versión. Lo que sigue congelado es el texto; lo que sigue cerrado con el tema
   publicado es la forma de completar (`requiresSubmission`).
2. **El autor fija qué se acepta** (`TEXT` | `FILE` | `TEXT_OR_FILE`) y el servidor lo hace
   cumplir. El formulario del estudiante solo enseña lo que aplica.
3. **Una entrega en cola es del estudiante hasta que alguien la revisa.** `SUBMITTED` se
   puede reemplazar (texto conservado, archivo sustituido); `APPROVED` no. La revisión
   empieza cuando el instructor decide, no cuando el estudiante pulsa enviar.
4. Quien revisa ve lo que se pidió al lado de lo entregado (plegado).

## 2026-09-23 — Matricular se comprueba antes; la cohorte se resume arriba

Origen: quinta y última pieza de la revisión UX del 23/9.

1. **Antes de matricular se enseña a quién y qué pasaría.** La hoja de matrícula comprueba
   con las mismas reglas que la matrícula (persona, fecha de nacimiento, menor con
   acudiente, ya matriculada, acceso hasta, aviso de cartera) y no deja pulsar con un
   impedimento a la vista; cada impedimento lleva a donde se arregla (la ficha de la
   persona). El error después de pulsar deja de ser la forma de enterarse.
2. **El documento o el correo nunca va en una URL.** La comprobación es `POST` aunque solo
   lea: una URL acaba en el historial y en los logs (Ley 1581).
3. **El resumen de la cohorte enseña lo que se opera, no lo que se calcula.** Seis cifras,
   cada una un enlace a donde se actúa; las de avance solo para quien tiene la capacidad de
   ver el avance. Sin gráficas: una cohorte de un colegio se opera, no se analiza.

## 2026-09-23 — Fase B: registrarse solo, entrar a la cohorte de introducción

Origen: `docs/plan-redefinicion-2009.md` Fase B (reunión del 20/9).

1. **Una sola regla de matrícula.** El registro público matricula con `enrollPerson`, la
   misma función que usa operación: menor sin acudiente, cohorte cerrada, acceso hasta
   cuándo, aviso de cartera. Si la matrícula falla, la cuenta queda y operación lo ve en la
   auditoría; una persona sin cuenta porque la cohorte estaba cerrada sería peor.
2. **Se pide fecha de nacimiento.** El plan no la listaba, pero sin ella no hay matrícula y
   no se sabe quién firma la política de datos. Un menor no firma (Ley 1581) y no se
   matricula solo: cuenta sí, matrícula cuando operación registre al acudiente.
3. **Un correo conocido no se registra encima.** Con cuenta, «inicia sesión»; con ficha sin
   cuenta, «pide tu invitación» (que sí prueba el correo). Lo contrario sería tomar una ficha
   ajena sabiendo un correo.
4. **El correo no se verifica al registrarse (decisión abierta).** `email_confirm: true`,
   como en la invitación, donde el enlace lo prueba. Aquí no hay prueba: el daño posible es
   ocupar un correo ajeno, y quien lo posee lo recupera por «Olvidé mi contraseña». Si se
   quiere verificación, es el flujo de confirmación de Supabase y un correo configurado.
5. **Sin clave «nombre + dos últimos dígitos de la cédula»** (ya en el plan): adivinable y
   usa un dato personal. El equivalente en fricción es el enlace de invitación.

## 2026-09-23 — Fase C: el acudiente mira, no estudia (decisión 7, revisada)

Origen: `docs/plan-redefinicion-2009.md` Fase C. Jhonny confirmó tocar `packages/domain`.

1. **La decisión 7 («GUARDIAN sin capacidades académicas») pasa a «GUARDIAN sin capacidades
   de acción».** Capacidad nueva `progress.read.ward`, por matrícula de pupilo: avance,
   exámenes y notas. Nunca `lesson.read` ni `assessment.take`: el acudiente no abre el
   player ni presenta nada por el pupilo. Se resuelve desde las matrículas del pupilo
   (`wardEnrollments`), no desde la membresía: un acudiente sin pupilo matriculado ve
   `/familia` vacía y un mensaje.
2. **La cartera solo para quien la paga.** `billing.read.own` sobre la matrícula del pupilo
   únicamente con `isFinancialResponsible` y `payerType PERSON`; con aliado, la cartera es
   del aliado. Con ella, «Pagar en línea» desde `/familia`.
3. **El acudiente ve lo que el estudiante ya puede ver, ni más.** Las notas pasan por la
   misma `reviewPolicy` que en `/aprender/resultados`; el avance es la misma vista que
   operación. No hay una tercera versión de la verdad.
4. **El consentimiento del menor sigue en papel.** `/familia` no firma nada; la firma
   digital del acudiente es una decisión aparte (canal, prueba de identidad).

## 2026-09-23 — La cohorte se opera por secciones y la versión se cambia con sus consecuencias a la vista

Origen: `docs/ux/decision-ux-2309.md`, ola 2.

1. **Una cohorte tiene una acción primaria a la vez.** Planificada: abrir. Abierta:
   matricular. Importar, exportar y cerrar viven en «Gestión». Cerrar pide confirmación
   porque no se deshace.
2. **El detalle se lee por secciones, no en una sola página larga.** Resumen (qué requiere
   atención), Ruta (contenido y versiones), Personas, Sesiones; las páginas que ya eran
   rutas propias (actividades, avance, importar) se enlazan desde la misma barra. La URL
   (`?seccion=`) es compartible.
3. **Cambiar la versión de una asignación dice antes qué pasa con el avance.** El botón
   «Actualizar a vN» avisa si la versión reabre los temas completados
   (`invalidatesProgress`) o conserva el avance. Si reabre, el estudiante recibe
   `lesson_reopened` con el enlace al tema. Una versión nueva de examen nunca borra
   intentos.
4. **«Ver como estudiante» no se construye sin una decisión de suplantación.** Mostrar la
   vista del estudiante con la sesión del staff exige decidir qué se registra, qué se
   bloquea (no presentar exámenes, no enviar actividades) y cómo se sale. Queda como
   decisión abierta.

## 2026-09-23 — El staff aterriza en una pantalla de situación, y cada persona ve sus espacios

Origen: `docs/ux/decision-ux-2309.md`, ola 3.

1. **`/inicio` dice qué requiere atención y nada más.** Ni configuración ni atajos: una
   lista de lo pendiente que la persona puede resolver, con el enlace a donde se resuelve, y
   tres cifras de cómo va el aprendizaje en 30 días. ADMIN y OPERATIONS aterrizan ahí; el
   instructor sigue en el constructor.
2. **Los embudos se miden con lo que ya se guarda.** Sin eventos de telemetría propios: el
   embudo de errores no se mide y la página lo declara en vez de inventar una cifra.
3. **Los espacios salen de las capacidades, no del rol.** Quien puede hacer algo en un área
   la tiene en el conmutador; con un solo espacio no hay conmutador.

## 2026-09-24 — La actividad se responde pregunta por pregunta, en la plataforma

Los clientes (nota de voz del 24/9) no quieren que el estudiante escriba las respuestas
aparte y suba un PDF: «ahí mismo, cuadrito por cuadrito, y al final enviar». Decisión de
Jhonny: `Lesson.activityPrompts: string[]` (enunciados, sin versionar como las
instrucciones) y `Submission.answers: {prompt, answer}[]` con el enunciado guardado junto
a la respuesta, para que la revisión vea lo que se preguntó aunque el autor lo cambie
después. Con enunciados, todas las respuestas son obligatorias y `text` queda en NULL; sin
enunciados, nada cambia. El borrador del estudiante guarda las respuestas juntas en el
aparato hasta enviar.

## 2026-09-24 — El texto de cierre del componente es general y no vive en la base

«Al enviar la evaluación sale ese texto y pasa al siguiente componente» (clientes, 24/9).
Decisión de Jhonny: un solo texto de cierre para toda la plataforma, felicitando por
terminar («Aprender es avanzar»), en la pantalla del intento entregado, con un botón a
`/aprender`, que ya sabe cuál es el siguiente paso. Nada nuevo en el esquema; si algún
día cada componente quiere su propio cierre, será un campo del examen.

## 2026-09-24 — «Componente», no «módulo»

Los clientes usan «componente» para la unidad del programa. Decisión de Jhonny: la
palabra cambia en todos los textos que ve la gente (mensajes y errores de la API); el
modelo, las rutas y los identificadores siguen diciendo `module`. La documentación de
`reference/` conserva «módulo» donde nombra el modelo.

## 2026-09-24 — Un tema se puede eliminar, solo si nadie lo ha visto

«No se borra nada, nunca» (plan/06) protege lo que alguien ya estudió. Un tema creado por
error o a medias, que ninguna cohorte tiene asignado y sin examen del tema, no lo ha visto
nadie: eliminarlo no le quita nada a nadie y evita una lista de archivados que crece con
cada prueba. Decisión de Jhonny: `DELETE /api/content/lessons/[id]` con esas dos
condiciones en el servidor y una validación extra en la pantalla y en la API —escribir el
título exacto—. En cualquier otro caso, archivar, y el editor lo dice en vez de ofrecer un
botón que falla.

## 2026-09-25 — Códigos legibles por entidad, asignados por la base

**Decisión**: `Person`, `Module`, `Lesson` y `Assessment` llevan un código legible con
prefijo y secuencial por institución (`PER-0001`, `COM-0001`, `TEM-0001`, `EXA-0001`),
generado por un trigger sobre una tabla `Counter` (patrón Basikon `Counter` +
`formatRegistration`). `Program` y `Cohort` conservan su código manual. Es el identificador
que se dice en voz alta y se escribe en un correo; el `cuid` sigue siendo la clave.

**Razón**: Jhonny (25/9): «un ID como en Basikon con registration». En la base y no en el
servicio porque una persona la crean cuatro caminos (registro, import, scripts, seed) y un
código que dependa de acordarse de pedirlo acaba faltando en alguno.

## 2026-09-25 — Los datos del examen se corrigen después de crearlo

**Decisión**: título, tipo, componente, tema del que es examen, asignatura y objetivo se
editan en «Datos del examen», con el mismo candado que los temas: con una versión publicada
no se cambia de componente ni de tema, porque los dos deciden dónde cae en la ruta que las
cohortes recorren. Las reglas del intento siguen siendo de la versión.

**Razón**: Jhonny (25/9). Hasta hoy lo fijado al crear era inmutable, como los temas hasta
el 18/9.

## 2026-09-25 — Un menor entra solo al componente de introducción

**Decisión**: la cohorte de introducción (`Institution.settings.introCohortId`) es el
componente gratuito de promoción, y en ella un menor de edad se matricula **sin acudiente**,
tanto por `/registro` como desde Cohortes → Matricular. En cualquier otra cohorte —los
programas de pago— sigue exigiéndose acudiente, y el consentimiento de datos del menor lo
firma ese acudiente cuando pasa a un programa de pago. La cartera sigue sin tocar nunca el
acceso académico de un menor.

**Razón**: los clientes (25/9, WhatsApp): «cuando es menor de edad se puede inscribir a un
curso gratuito libremente, no es necesario agregar acudiente, contrario de los cursos
pagos». Hasta hoy el registro de un menor creaba la cuenta sin matrícula y decía que
operación completaría con el acudiente.

## 2026-09-25 — Fase de negocio 1: el precio es un dato del programa

**Decisión**: cada programa tiene una lista de precios (`ProgramPrice`): monto en pesos,
periodo (`ONE_TIME`, `MONTHLY`, `PER_MODULE`), rango de grados opcional y vigencia. Un
precio se archiva, nunca se edita ni se borra. El plan de pagos de una matrícula referencia
el precio del que salió su total (`PaymentPlan.priceId`); el total sigue siendo editable
por operación, pero deja de ser un número sin origen.

**Razón**: los clientes venden «grado 6 a 8: $120.000 c/m; 9 a 11: $90.000 c/m» y hasta hoy
el único monto del sistema era el total de cada plan, escrito a mano. El «c/m» (mes o
componente) es una decisión abierta de los clientes: por eso el periodo es un dato del
precio y no una suposición del código. Revisión de schema del 25/9, aceptada por Jhonny.

## 2026-09-25 — Fase de negocio 2: el programa dice qué vende y el componente en qué grado va

**Decisión**: `Program.kind` con la lista de los clientes (bachillerato, inglés, técnico,
refuerzo, pre-ICFES, pregrado, otro). `Module.grade` es el grado escolar del componente y
`Enrollment.entryGrade` el grado por el que entra una matrícula; la posición de entrada
(`startsAtModule`, 20/9) se calcula desde el grado y se guarda también. Con componentes por
grado, matricular pide el grado de entrada, no una posición.

**Razón**: el negocio habla en grados —precio, ingreso, graduación— y el schema solo sabía de
posiciones, que cambian al reordenar. Revisión de schema del 25/9.

## 2026-09-25 — Fase de negocio 3: «gratis» es un dato del programa, no un JSON

**Decisión**: `Program.pricing` (`FREE` | `PAID`). Un programa gratuito no genera cartera y
en él un menor de edad se matricula sin acudiente (la regla del 25/9 pasa de «la cohorte de
introducción» a «cualquier programa gratuito»). `Institution.introCohortId` es una columna con
FK (antes `settings.introCohortId`): la cohorte en la que entra quien se registra. La
plataforma dice «gratis» donde toca: al registrarse y en `/aprender`.

**Razón**: «gratis» decidía matrícula automática y acudiente y vivía en un campo JSON cuyo
comentario decía «nada de negocio crítico aquí». Los clientes: «lo que le brindamos gratis
de promoción, digámoslo así». Revisión de schema del 25/9.

## 2026-09-25 — Fase de negocio 4: el componente cuenta de qué va y cómo se cierra

**Decisión**: `Module.description` (se lee en la ruta del estudiante) y `Module.closingText`
(se lee al enviar el cuestionario del componente; vacío = texto general). Supera en parte la
decisión del 24/9 («el cierre es general, no se guarda»): ahora es por componente cuando el
equipo lo escribe, general si no. El video de introducción sigue en el primer tema del
componente mientras no haya dónde gestionar subtítulos y transcripción de un medio del
componente (regla de accesibilidad no negociable).

**Razón**: el negocio da a cada componente descripción, video de entrada y cierre; el schema
solo tenía posición y nombre. Revisión de schema del 25/9.

## 2026-09-25 — Lo que la revisión del schema cambia hoy y lo que espera a un caso real

**Decisión**: se aplican solo dos cosas: en programas con grados la matrícula recibe el grado
y no una posición suelta (`startsAtModule` pasa a ser la traducción guardada del grado), y
`ProgramPrice` es inmutable (se archiva y se crea otro; el plan de pagos no guarda snapshot
porque el precio referenciado no cambia). `ProgramModule`, `GradeEntry` ponderado,
`entryModuleOverride`, proyecciones materializadas y periodos académicos quedan anotados con
su disparador en `docs/negocio/resumen.md` §5, no se construyen por adelantado.

**Razón**: no complicar el modelo con capacidades que nadie ha pedido; cada una tiene un
momento claro en que se vuelve necesaria y una migración clara cuando llegue.

## 2026-09-25 — El estudiante se inscribe solo en lo gratuito, y el curso es el componente — **SUPERADA el 1/12**

**Decisión**: `/aprender` enseña los cursos gratuitos abiertos en los que la persona no está,
con un botón «Inscribirme». El curso que se elige es el **componente** (cliente, 25/9: «los
componentes son los cursos a tomar»); el programa es la ruta que los ordena y la cohorte, el
grupo con fechas. Inscribirse crea la matrícula en esa cohorte por `enrollPerson` con la
persona como actor, entrando por ese componente. Lo de pago no aparece ahí: la matrícula de pago la
hace operación, con plan de pagos y, si es menor, acudiente. Quien se retiró o terminó una
cohorte no la vuelve a ver: volver a entrar es de operación.

**Razón**: el negocio vende la introducción gratuita como puerta («regístrate y entra»); si el
registro ocurre antes de que exista la cohorte, o el estudiante quiere otro curso gratuito
después, no había ningún camino salvo escribir a la institución. Jhonny, 25/9.

**Pendiente que destapa**: la matrícula sigue siendo por cohorte. Quien entra por un componente
ve ese y los siguientes; tomar uno anterior después es de operación. Se decide cuando haya un
programa con varios cursos sueltos, no antes.

## 2026-09-27 — Actividades que se aprueban solas

**Decisión**: cada tema con actividad tiene la opción «Aprobar automáticamente al entregar»
(`Lesson.activityAutoApprove`, en la tarjeta de la actividad del editor). Con ella, la entrega
queda aprobada al enviarse, el tema se completa en el acto y el equipo no recibe aviso; sin
ella, todo sigue como el 23/9: revisión del instructor con aprobar o devolver.

**Razón**: las actividades del componente de introducción son de reflexión («Un día difícil»,
«Carta a mí mismo/a»); lo que cuenta es hacerlas, y una cola de revisión para eso sería un
cuello de botella artificial y una espera para el estudiante. Jhonny, 27/9.

## 2026-09-27 — La congelación es de la cohorte, no del contenido

**Decisión**: las versiones de tema y examen siguen siendo inmutables, pero la asignación de
cada cohorte viva sigue por defecto a la última versión publicada: al publicar, pasa sola,
aplicando la regla de reabrir si `invalidatesProgress`. «Congelar» pasa a ser fijar una
asignación en su versión (`pinnedVersion`, desde la pestaña «Ruta» de la cohorte), y es la
excepción. Para el autor, publicar se siente como «guardar cambios».

**Razón**: Jhonny quería cursos con contenido base editable cuando se quiera. Hacer el
contenido mutable de verdad perdía tres cosas que un colegio necesita: saber con qué texto
completó cada estudiante, la puerta de validación de accesibilidad al publicar, y un sitio
donde vivir `invalidatesProgress`; además obligaba a dos regímenes distintos para tema y
examen (un examen mutable cambia la nota de quien ya lo hizo). Mover la congelación a la
cohorte da lo mismo en la práctica y conserva todo eso. Jhonny, 27/9.

**Descartado**: `LessonVersion` editable en caliente; un «publicar sin propagar» como opción
del autor (la excepción la decide quien lleva la cohorte, no quien escribe).

## 2026-09-29 — La verificación en dos pasos del personal es un ajuste

**Decisión**: `Institution.requireStaffMfa` (por defecto activo) decide si administradores y
operaciones pasan por el segundo factor al entrar; se cambia en Admin → Institución →
«Acceso del personal», con aviso de lo que se pierde al apagarlo. Estudiantes, acudientes y
aliados nunca lo tuvieron.

**Razón**: Jhonny, 29/9: para una institución pequeña el MFA obligatorio es una fricción que
debe poder decidir el propio colegio. Se conserva como valor por defecto porque el plan de
seguridad (plan/03 «MFA para staff») lo daba por fijo y un despliegue existente no debe
relajarse solo. Apagarlo no borra los factores ya configurados, así que volver a exigirlo no
pide volver a escanear.

## 2026-10-03 — Lo que el cliente decidió en la reunión del 3/10

**Decisiones** (transcripción en `docs/` vía Jhonny; mapa en la bitácora):

1. **La ruta se recorre taller a taller.** Dentro del componente: temas del taller, cada uno
   con su actividad, el cuestionario del taller y su «Aprender es avanzar» (ahora
   `Assessment.closingText`, con `Module.closingText` como respaldo). Antes todos los
   cuestionarios sin tema caían juntos al final del componente.
2. **El componente es la unidad de bloqueo, y se habilita a mano.** El siguiente componente
   está bloqueado hasta que operación lo habilita desde la ficha de la matrícula, con una
   ventana de fechas opcional por componente. Dentro del componente el avance es libre y se
   puede hacer en una sentada. Sin certificado por componente; al terminar, «siguiente
   componente» y los demás en gris.
3. **Cuestionarios:** máximo 2 intentos, 60 % para aprobar (siguen siendo valores por examen);
   tras el primero fallido se avisa «es tu último intento»; perdidos los dos se muestran las
   respuestas correctas (`FULL_AFTER_LAST_ATTEMPT`) y se sigue: perder no bloquea.

**Razón**: es el modelo pedagógico y comercial del cliente (bachillerato por componentes, cada
componente se paga y se habilita cuando el estudiante escribe). La plataforma ya tenía las
piezas (`Subject`, `Module`, `maxAttempts`, `passPercent`, `ReviewPolicy`); faltaban el orden
por taller, el bloqueo por componente y la política de revisión.

**Condición**: el bloqueo manual «hasta que paguen» es acceso por pago, y «la mora nunca toca
el acceso académico de un menor» no se negocia. Se implementó como regla general porque el
cliente confirmó que **hoy no hay menores matriculados** (Jhonny, 3/10). Si entra un menor,
hay que decidir cómo se habilita su siguiente componente sin depender del pago (por fechas,
o por acudiente) antes de matricularlo. El código no mira cartera al habilitar: la decisión
de cuándo habilitar es de operación.

**Descartado**: bloquear al perder el cuestionario; fechas por tema; un certificado por
componente; una bandera por programa para apagar el bloqueo (hoy lo apaga `progression:
FREE` de la cohorte).

## 2026-10-06 — Los cursos de pago también se ven en `/aprender`, y se piden — **SUPERADA el 1/12** en lo de los cursos

**Decisión**: el catálogo de `/aprender` enseña los cursos abiertos **gratuitos y de pago**
(Jhonny, 6/10: «habrá cursos gratis y otros de pago según el modelo de negocio»), los
gratuitos primero. Cada tarjeta dice el precio vigente (`currentPriceFor`: monto y periodo) o
«Gratis», los temas, si tiene examen y hasta cuándo está abierta. El gratuito se toma ya
(«Inscribirme y empezar» lleva al primer tema). El de pago **no** se matricula solo: «Quiero
inscribirme» avisa a operación y administración (aviso `enrollment_requested`, uno por persona,
curso y día) y ofrece WhatsApp con el mensaje escrito. La matrícula de pago la sigue haciendo
operación, con plan de pagos y, si es menor, acudiente.

**Qué cambia de la decisión del 25/9**: allí «lo de pago no aparece». Ahora aparece, pero el
camino de matrícula es el mismo: la persona solo pide.

**Razón**: quien termina el curso gratuito de entrada no tenía cómo saber que había más, ni a
qué precio, sin escribir a la institución. Pedir desde la tarjeta deja el rastro en operación.

**Descartado**: pagar en línea desde la tarjeta (no hay pasarela; los pagos los registra
operación); esconder el precio hasta pedir.

## 2026-10-06 — Los componentes del bachillerato son generales y cuestan lo mismo

**Decisión** (cliente, vía Jhonny, 6/10): un componente no tiene grado fijo. El contenido de
Fundamentos y Consolidación se escribió para los grados 6 y 7, pero la idea es que sirva en
general, así que en la plataforma van sin `Module.grade` y la matrícula entra por posición, no
por grado (`enrollments.service.ts`: un programa sin grados acepta `startsAtModule`). El precio es
uno solo: 95.000 COP por componente (`ProgramPrice` sin rango de grados, `PER_MODULE`).

**Qué reemplaza**: la clasificación del documento del cliente («grado 6 a 8 $120.000 c/m; 9 a 11
$90.000 c/m»), que el cliente dio por superada.

**Abierto**: si más adelante un componente debe declarar para qué grados se escribió (6 y 7), hoy
`Module.grade` es un solo número; haría falta un rango (`gradeFrom`/`gradeTo`), que es cambio de
schema.

## 2026-11-05 — Bot de WhatsApp y bandeja de mensajes en el admin

**Decisión** (Jhonny, 5/11): el número de WhatsApp de ALBA lo atiende un bot que saluda con un menú
(«Programas y precios», «Cómo inscribirme», «Soporte de la plataforma», «Hablar con un asesor»;
irán cambiando). «Hablar con un asesor» deja el chat esperando en `/mensajes` y avisa a quienes
atienden (plantilla `nuevo_chat` a sus WhatsApp, con «Tomar chat», y aviso en la plataforma). El
primero que lo toma es el único que responde, desde la bandeja, hasta cerrarlo; si la persona
vuelve a escribir después, la atiende el bot otra vez.

**Por qué una bandeja y no el WhatsApp personal de cada asesor**: todo lo que manda el número de
ALBA cae en un solo chat del WhatsApp personal, mezclado; la bandeja da un hilo por persona, el
historial, el reparto y no expone números personales. Queda abierta a otros canales
(`MessagingChannel`).

**Límites de la primera versión**: solo texto (un archivo llega como `[image]`, `[audio]`…); en
WhatsApp se responde dentro de las 24 h desde su último mensaje; la bandeja se refresca cada pocos
segundos, sin tiempo real; sin aviso automático si nadie toma el chat en X minutos (necesita un
cron más frecuente que el diario).

**Configuración**: `/admin/institucion` › WhatsApp: el Phone number ID y los WhatsApp de quienes
atienden (5/11: +57 310 250 2207, +57 313 835 0120 y +33 6 52 61 47 89).

**Schema**: `Conversation`, `ConversationMessage` y sus enums; `Institution.whatsappPhoneNumberId`
y `whatsappAgentPhones` (migración `20261105010000_messaging`). Pendiente de aprobación: añadir
los dos modelos a `TENANT_SCOPED_MODELS` (`lib/db/tenant.ts`, archivo protegido); mientras tanto
cada consulta lleva su `institutionId`.

## 2026-11-27 — La app empieza por el equipo: Mensajes

**Decisión** (Jhonny, 27/11): la app es para el equipo (ADMIN y OPERATIONS) y para los
estudiantes, y empieza por el equipo con la bandeja de mensajes (M1); lo del estudiante pasa a
M2. Corrige el «estudiante primero» de la entrada siguiente.

- El equipo entra con su segundo factor si la institución lo exige: código TOTP tras la
  contraseña. Quien no lo activó lo hace en la web.
- El estudiante sigue entrando, con la pantalla provisional hasta M2.
- Otro rol (instructor, coordinador, acudiente, aliado) ve «Usa la web».

**Por qué**: pendiente de que Jhonny lo escriba.

## 2026-11-27 — App móvil con Expo y `@fluxus-ui/native`, estudiante primero — **CORREGIDA el 27/11**

**Decisión** (Jhonny, 27/11): ALBA tiene app en `apps/mobile`, con Expo 58 y los componentes de
`@fluxus-ui/native`, copiados en `packages/fluxus-native` mientras no estén en npm (desde el 28/11,
de npm: 0.3.0, con `@fluxus-ui/icons`; la copia se borró). Es un cliente
más de la misma API y empieza por el estudiante: M0 el acceso; M1 su ruta, los temas, la
evidencia, las notificaciones, su cuenta, el calendario y las constancias; M2 exámenes y
actividades; M3 push y tiendas. Detalle: `reference/03-ui/movil.md`.

- **Supera** «sin app móvil: PWA responsive» (9/9) y saca la app de «Fuera del MVP» (14/9).
- **La web no cambia**: sigue con Radix + Tailwind; Fluxus es solo de la app. **SUPERADA el 2/12.**
- **Sesión**: por token (`Authorization: Bearer`) desde M0, como en don-pepo; la app no usa
  cookies (Jhonny, 27/11, en vez de probar primero la cookie de la web). Tokens en
  `expo-secure-store`; la sesión dura lo que diga la configuración de Supabase.
- **Tema**: los valores exactos de `packages/design-tokens`, en el formato de Fluxus y con su
  validador de contraste. Letra: Atkinson Hyperlegible Next en tres caras estáticas.

**Por qué**: pendiente de que Jhonny lo escriba.

**Descartado**: un solo código para web y app con `react-native-web`: obligaría a reescribir una
web que ya funciona.

## 2026-11-27 — Avisos al asesor: mensaje nuevo y lo que sigue esperando

**Decisión** (Jhonny, 27/11): a quien atiende se le avisa por la campana y por WhatsApp
(plantilla `mensaje_pendiente`):

- **Mensaje nuevo** en el chat que atiende, solo si no lo tiene abierto: la bandeja marca
  `Conversation.agentSeenAt` cada 10 s mientras el chat está a la vista, y con menos de 30 s no se
  avisa. Como mucho uno cada media hora por chat.
- **Recordatorios a los 10 y 30 min**, en horario de asesores: un chat en espera que nadie tomó
  (a todo el equipo de operación y administración, y a los WhatsApp de asesores) y un chat tomado
  cuyo último mensaje es de la persona y nadie responde (solo a quien lo atiende, a su teléfono).
  En un chat tomado se cuenta desde su último mensaje o desde que lo tomaron, lo que sea después;
  al tomarlo cuenta como visto. Después de los dos, para.
- El WhatsApp personal solo va a quien sigue en el equipo (operación o administración).
- **Fuera de horario** (Jhonny, 27/11): si la persona escribe en un chat en espera o tomado, el
  bot le responde con el horario y el correo de soporte («déjanos tu mensaje… un asesor te
  contactará»), una vez cada 12 h (si ya se le dijo el horario al pasar a la fila, no se repite).
  Al asesor solo le llega la campana; el WhatsApp sale con el recordatorio al abrir el horario. El
  aviso del bot no cuenta como respuesta para los recordatorios.

El WhatsApp sale solo si la campana creó un aviso nuevo: la deduplicación de la campana es la
que evita repetirlo. Sin la plantilla configurada, solo la campana.

**Schema**: `Conversation.agentSeenAt` (migración `20261127010000_conversation_agent_seen`).

**Descartado**: avisar al momento cada mensaje de un chat en espera (ya se avisó al entrar en la
fila); recordar sin límite.

## 2026-11-27 — La bandeja muestra los audios, fotos y documentos del chat

**Decisión** (Jhonny, 27/11): lo que la persona manda por WhatsApp se ve en `/mensajes`: el
audio con reproductor, la foto, el video y el documento para descargar. Se bajan de Meta al
llegar, porque su enlace caduca, y se guardan en el bucket privado `media`; el equipo los pide
por una ruta propia que firma en cada pedido, así el reproductor no se rompe al caducar la URL.
Solo audio, JPEG/PNG/WebP y MP4/3GP se muestran; lo demás se descarga.

- La leyenda de una foto o un documento se guarda como el texto del mensaje.
- Se borran con la conversación: en la retención de 12 meses y al anonimizar a la persona.
- Tope de 20 MB por archivo; lo que no se pudo bajar queda como antes, `[audio]`.
- El bot no cambia: un archivo fuera de un formulario sigue sin entenderse.

**Schema**: `ConversationMessage.mediaType`, `mediaMime`, `mediaPath`, `mediaName` (migración
`20261127000000_message_media`).

**Descartado**: pedir el archivo a Meta al abrirlo, sin guardarlo (deja de verse cuando Meta lo
borra); transcribir los audios (otro paso, si hace falta).

## 2026-12-07 — «Terminas en unos 6 meses»; los grados, en julio y en diciembre

**Decisión** (Jhonny, 7/12, con el calendario que dio Kris el 6/12): el sitio y el bot ya no dicen
«te puedes graduar en 6 meses», sino «puedes terminar en unos 6 meses, y los grados son en julio
y en diciembre». Los grados de hoy: julio para quien termina en junio, diciembre para quien
termina en noviembre. El calendario B suma abril (terminar en marzo) desde 2028, y octubre
(terminar en septiembre), que falta confirmar si también es desde 2028.

**Por qué**: el grado es el siguiente después de terminar. Quien empieza en enero termina en julio,
después del corte de junio, y se gradúa en diciembre: unos 11 meses, no 6.

**Pendiente**: calcular el grado según la fecha («si empiezas este mes, tu grado podría ser en
julio de 2027») cuando Kris confirme los cortes y si valen para todos los colegios aliados. La
resolución del colegio aliado sobre la duración (lámina 15) sigue sin llegar.

## 2026-12-07 — El estudiante llega al asesor en un toque; el equipo atiende con tarjetas en el teléfono

**Decisión** (Jhonny, 7/12: «muestra tarjetas en vez de tablas, los estudiantes deberían también
poder comunicarse fácilmente con el asesor»):

- **Estudiante**: «Asesor» está en todas sus páginas: en la barra de abajo en el teléfono y en la
  de arriba desde `lg`. Abre WhatsApp (correo si la institución no tiene teléfono) con un mensaje
  que **pide asesor** («Hola, soy Ana. Quiero hablar con un asesor sobre mi programa.»), y el bot
  lo pasa a la bandeja en vez de responder él. Pedir un asesor con todas las letras gana a
  cualquier otro tema del bot.
- **Equipo**: en el teléfono (por debajo de `sm`), `/mensajes` y `/solicitudes` son tarjetas, no
  tablas; desde `sm`, la tabla de siempre.

**Por qué**: el botón de ayuda del estudiante («tengo una pregunta sobre mi programa») caía en
el tema «programas» del bot, que responde precios de venta, y no en la bandeja; y solo estaba en
el inicio. En el teléfono, una tabla de tres columnas partía cada celda y dejaba los botones en
una columna estrecha.

**Descartado**: el enlace en la barra de arriba también en el teléfono (la partía en dos filas,
109 px en vez de 61); un código de referencia en el mensaje (decisión del 6/12).

## 2026-12-07 — Del nombre a su página: enlaces entre páginas del equipo

**Decisión** (Jhonny, 7/12): en el panel del equipo, el nombre de una persona, su matrícula, su
cartera o su chat lleva a su página, y cada ficha muestra lo relacionado (los chats de la
persona, por ejemplo). Es lo que pedía «atajos» el 6/12; los atajos de teclado y el buscador con
⌘K fueron una lectura mía, no el pedido.

**Regla**: un enlace sale solo si quien mira puede abrir esa página, con la misma capacidad que
la página pide (`lib/nav/staff-links.ts`); si no, el nombre queda en texto.

## 2026-12-06 — La barra del equipo: Operación arriba — **SUSTITUYE el orden del 19/9**

**Decisión** (Jhonny, 6/12): en la barra lateral del equipo, Operación va justo después de
Inicio; debajo, Plan de estudios y Contenido (en el orden de creación de un curso, que se
mantiene dentro de cada grupo) y Administración al final. Solicitudes lleva, como Mensajes,
cuántas esperan.

**Por qué**: el orden de creación (19/9) se eligió con siete destinos que se veían a la vez. Hoy
son trece, y en una pantalla de 682 px de alto la mitad de Operación quedaba bajo el pliegue,
que es donde el equipo pasa el día. Quien arma el plan de estudios lo hace pocas veces; quien
atiende, todo el día.

**Descartado por ahora**: plegar Plan de estudios, Contenido y Administración (la propuesta del
lienzo). El grupo de Fluxus (`NavGroup`) no se pliega; hacerlo a mano rompería la navegación
del cajón. Si hace falta, es un pedido a Fluxus.

## 2026-12-06 — El equipo empieza por la bandeja: cola, conversación y ficha en una pantalla

**Decisión** (Jhonny, 6/12): del juicio al lado del equipo se hace primero la bandeja de tres
columnas: quién espera (con el tiempo a la vista), la conversación y la ficha del estudiante al
lado. Por fases, con auditoría al final de cada una, como la portada. Después vendrán el menú con
«Operación» arriba y el buscador con atajos, y las listas compactas de Personas y Cartera.

**Por qué**: es donde el asesor pasa el día y lo que más pasos le quita. Hoy atender un chat pide
abrir tres páginas (el chat, la persona y la cartera), y 7 de los 15 chats revisados (9 nov a
5 dic) no llegaron a hablar con una persona.

**Qué no cambia**: quién puede ver qué. La ficha al lado del chat no muestra datos personales que
hoy piden abrir `/personas/[code]` (documento, fecha de nacimiento): esa página deja rastro en la
auditoría y así sigue.

## 2026-12-06 — El mensaje de WhatsApp no lleva referencia

**Decisión** (Jhonny, 6/12): el mensaje que el sitio deja escrito en WhatsApp no lleva la página
ni la campaña. Se probó una línea corta y a la vista al final («(Ref.: portada · google ·
bach-dic)») y se retiró el mismo día, al verla: mejor sin referencia a la vista.

**Qué se pierde**: saber de qué página o de qué anuncio sale cada conversación. La medición queda
en conjunto (cuántos clics a WhatsApp por página y por campaña), en la analítica y no en el chat.

**Sin decidir**: una marca que no se vea (caracteres invisibles en el texto). Daría la referencia
por conversación, pero la persona enviaría algo que no ve; no se hace sin decidirlo aparte.

## 2026-12-06 — Portada A+B: la acción en la primera pantalla y WhatsApp como barra en el teléfono

**Decisión** (Jhonny, 6/12): la portada combina dos de las tres propuestas del lienzo «Portada
ALBA: tres propuestas». De la A, la acción y la prueba van en la primera pantalla; de la B, el
formulario es un toque: «¿Hasta qué grado llegaste?» dice desde dónde sigue la persona y abre
WhatsApp con el grado ya escrito. En el teléfono, el círculo de WhatsApp pasa a ser una barra fija
de ancho completo; el logo lleva un punto de aviso (un punto, no un «1»: no hay mensaje sin leer).

**Por qué**: más del 60 % llega por el teléfono, donde la portada medía 14 pantallas y el
formulario estaba en la 11; y en los chats casi todos preguntan por el precio y por su grado. El
precio va en la entradilla.

Se hace por fases, con auditoría al final de cada una (`docs/estado.md`). La C (mosaico de
pruebas) espera a tener opiniones publicadas.

**Descartado**: el formulario de tres campos en el hero (en el teléfono es más fricción que un
toque; sigue al final de la página); un contador falso en el logo de WhatsApp.

## 2026-12-06 — Opiniones en el sitio: el estudiante autoriza, el equipo elige

**Decisión** (Jhonny, 6/12): las opiniones de la encuesta de etapa pueden salir en la portada,
firmadas con el primer nombre y la inicial del apellido («Laura M. · Introducción»). Dos llaves:
el estudiante autoriza (una casilla opcional en la encuesta, solo con comentario, o por escrito por
WhatsApp o correo y el equipo lo registra en `/cohortes/[cohortId]/opiniones`), y el equipo
(`cohort.manage`) elige cuáles publica. El promedio público sigue contando todas las respuestas y
las opiniones solo se ven junto a él (desde 10 respuestas), con la nota «Publicadas con la
autorización de cada estudiante». Retirar la autorización las quita del sitio; anonimizar a la
persona también. Todo cambio se audita (`module_feedback.<acción>`).

Para las que ya existen: el equipo pide la autorización por escrito y la registra. Para
desarrollo, `packages/scripts/seed/opiniones-prueba.ts --ref <ref>` (ids `prueba-op-…`).

**Por qué**: opiniones reales, legibles e indexables (HTML del servidor y `Review` dentro del
`Course` del JSON-LD), sin publicar el nombre de nadie sin su permiso (Ley 1581) y sin reseñas
inventadas ni elegidas sin decirlo (Google, 24/7/2026).

**Schema**: `ModuleFeedback.publishConsentAt`, `publishConsentById`, `publishedAt` (migración
`20261206000000_feedback_publish`). La política de datos suma la finalidad (sección 4).

**Descartado**: publicar sin autorización expresa; nombre completo; publicar todo lo autorizado
sin elegir; reseñas en la `Organization` (Google no las admite).

## 2026-12-02 — Fluxus también en la web, con la marca ALBA

**Decisión** (Jhonny, 2/12): la web adopta Fluxus (`@fluxus-ui/ui`) todo lo posible y el producto
toma la marca ALBA aprobada el 5/10, para que web y app sean un solo sistema. El estudio y las
fases están en `plan/14-fluxus-web.md`.

**Supera** «La web no cambia: sigue con Radix + Tailwind; Fluxus es solo de la app» (27/11).
Tailwind se queda para componer pantallas; Radix y `motion` salen al terminar.

**PROPUESTAS**, pendientes de Jhonny (detalle en el plan):

- Un solo fichero de tema para web y app, en `packages/design-tokens`.

**La CSP no se abre** (Jhonny, 2/12): Fluxus se adapta para no escribir estilos en línea. El
mecanismo propuesto está en el plan («CSP: Fluxus sin estilos en línea»).

**Aprobado** (Jhonny, 2/12): Lexend en títulos y Atkinson en lectura, controles y cifras (supera
en parte «Tipografía: una sola webfont», 17/9).

**Aprobado** (Jhonny, 2/12): la paleta ALBA en el producto, acento `#2563EB`, navy `#0D2B5B` y
amarillo `#FBBF24`. Supera el acento `#0047BA` y el `brand.yellow` `#F5C400` del 19/9; el rojo
deja de ser color de marca.

**Por qué**: hoy la marca vive en tres sitios (los tokens del producto, el tema de la app y la
portada) y el producto sigue con los colores de Colombia Estudia.

**Decidido** (Jhonny, 3/12): un componente de ALBA que sustituye Fluxus se borra cuando ya no lo
usa nadie; es la excepción a «componentes retirados no se borran» (`DESIGN.md`). El historial de
git lo conserva. Primeros: `atoms/badge` y `molecules/empty-state`.

**Decidido** (Jhonny, 3/12): `EmptyState` es el de Fluxus tal cual (centrado, sin fondo, título
de 24 px), con el título en `<p>` (`titleAs="p"`) para no tocar los encabezados de cada pantalla.

**Decidido** (Jhonny, 3/12), fase 3 del plan 14: `FormField` se queda en ALBA con su contrato de
accesibilidad (ayuda bajo el campo, error con `role="alert"`, `aria-required` sin `required`
nativo) y sus controles pasan a `Input`, `Select` y `Textarea` de Fluxus; el `Field` de Fluxus no
se usa. Los controles sueltos pasan a Fluxus, también casillas (`Checkbox`) y radios
(`RadioGroup`), primero en el equipo; los del estudiante y del área pública esperan a que Fluxus
pase en un iPhone.

**Decidido** (Jhonny, 3/12), fase 4: `Dialog`, `Menu`, `Tooltip` y `Toast` pasan a Fluxus en lo que
Fluxus ya cubre; lo que falta se pide a Fluxus y espera a que llegue.

**Decidido** (Jhonny, 5/12), fase 5: el cajón del teléfono del equipo pasa a Fluxus y se piden a
Fluxus grupos con título y un cajón en estrecho; con Fluxus 0.22 la navegación del equipo es el
`AppShell` de Fluxus. La del estudiante espera al iPhone.

**Decidido** (Jhonny, 5–6/12), fase 6: pestañas de una ficha sobre `Segmented` de Fluxus; la
alternancia de vista (`SegmentedControl`) también, con botones; `DataTable` sobre el de Fluxus una
vez tuvo lo pedido, con la API de ALBA; las fechas del equipo sobre `DatePicker` cuando se pudo
escribir y borrar; `FileDrop` en importar CSV y en la portada de un programa, no en el botón de
imagen de un bloque del editor; los iconos del equipo y compartidos a `@fluxus-ui/icons` aunque
suba la primera carga +2 a +12 kB, con pedido de un módulo por icono; `CircleCheck` → `tick` y
`Library` → `folder` mientras Fluxus no tenga `circleCheck`.

## 2026-12-01 — Pagar el siguiente componente en línea, al pedirlo

**Decisión** (Jhonny, 1/12): al pedir el siguiente componente, el estudiante puede marcar «Quiero
pagar en línea» y pagarlo con Bold; desde `/solicitudes`, el equipo puede enviar el mismo link al
correo o copiarlo. Se cobra componente por componente con el precio `PER_MODULE` del programa (hoy
$95.000); quien quiera pagar varios a la vez habla con el asesor. Al confirmar Bold el pago, el
componente se habilita solo y la solicitud se cierra (etapas por cuota, 20/11).

El cobro es una cuota nueva del plan que abre ese componente (`unlockModuleIds`); sin plan, se crea
uno de una cuota. Solo se ofrece:

- a un adulto (a un menor nunca se le condiciona el acceso al pago);
- sin plan, o con un plan pagado por la persona cuyo precio es por componente: un plan que ya cubre
  el programa no se cobra dos veces;
- con un precio `PER_MODULE` vigente para el programa y el grado del componente;
- con Bold configurado.

La cuota vence el mismo día. Descartar la solicitud anula la cuota si no tiene pagos ni un link
vigente.

**Por qué**: el equipo pedía el pago por WhatsApp y habilitaba a mano; con el link, pagar y abrir el
componente es un solo paso y no depende de que alguien esté conectado.

## 2026-12-01 — Sin catálogo: el plan de estudio lo asigna un tutor

**Decisión** (Kris y Jhonny, 1/12): el estudiante ya no ve ni elige cursos. Se borra el catálogo
(`/aprender/catalogo`, la página de cada curso, «Otros cursos», «Cursos que puedes tomar» y las dos
APIs `POST /api/learn/catalog/[cohortId]/enroll` y `…/request`). En su lugar, el inicio dice
«Comunícate con un tutor para que te asigne el plan de estudio» con el WhatsApp de la institución.
La ruta queda así: la inscripción la hace el equipo, el bot o la persona en `/registro`, que la
matricula en la introducción gratuita; el estudiante escribe al WhatsApp; el equipo decide el
componente y el plan de pagos y marca qué etapa abre cada cuota; al pagar, la etapa se abre sola
(etapas por cuota, 20/11).

Además, por ahora: el inicio no muestra fechas («Lo que viene» ni la agenda), el calendario sale
del menú de la web y de las pestañas de la app (la página, la pantalla y su API se quedan), y
«Tu etapa» dice el nombre del componente sin «Etapa n de m», y el inicio ya no muestra «Tu ruta»
(todas las etapas del programa con su estado o su cuota).

**Por qué**: un catálogo abierto hacía que cada quien eligiera solo y sin asesoría; las fechas de
las cohortes aún no están organizadas y confundían; sin el número de etapas, el equipo puede
ubicar a cada alumno en el componente que le corresponda.

**Supera** «El estudiante se inscribe solo en lo gratuito» (25/9) y «Los cursos de pago también se
ven en `/aprender`, y se piden» (6/10) en lo de los cursos; pedir que habiliten el siguiente
componente se queda.

## 2026-11-30 — App 1.0 en las tiendas: Pagos solo para consultar

**Decisión** (Jhonny, 30/11): la primera versión pública (1.0.0) sale en App Store y Google Play
con la pestaña Pagos **solo para consultar**: cuotas, estado, acuerdo y pagos hechos, sin «Pagar
en línea», sin «Enviarme el link al correo» y sin el enlace a los datos de transferencia.

**Razón:** Apple (3.1.1 y 3.1.3) y Google Play piden su propio cobro para lo que se consume en la
app y no aceptan botones ni enlaces que lleven a pagar fuera; un botón así puede tumbar la revisión.
El pago sigue como antes fuera de la app: la web, la transferencia o el asesor por WhatsApp. La
API (`POST /api/learn/account/pay`) no cambia; la usa la web.

**Abierto:** la cuenta de Apple es individual (vendedor: la persona, no ALBA) y la regla 5.1.1(ix)
pide que las apps con datos sensibles las publique la entidad; puede pedirse en la revisión.

## 2026-11-30 — App: la marca en las pantallas, el perfil del estudiante y el movimiento

**Decisión** (Jhonny, 30/11), sobre el lienzo «ALBA móvil — branding»
(https://claude.ai/artifact/3SjTiKcg9k2JAoLJgkgBkw). Tres fases, cada una con su auditoría:

- **F1, la marca:** cada pantalla principal abre con una cabecera azul marino (`#0D2E6E`, el Azul
  Oscuro del manual) con el logo blanco, cerrada por una ola con una línea amarilla. Títulos en
  **Lexend** (600 y 700); el resto sigue en Atkinson. Fotos de la web en Acceso, Perfil y la
  Cuenta del equipo.
- **F2, el estudiante:** pestañas **Mi ruta · Calendario · Pagos · Perfil**, como se decidió el
  28/11 («App: camino a producción»); los avisos, en una campana en la cabecera de Mi ruta.
  **Perfil:** el programa, los datos de la persona (de solo lectura; el documento, con los 4
  últimos dígitos), los ajustes (apariencia y transcripción siempre abierta) y la seguridad.
  Los ajustes se guardan en el teléfono, como la web guarda los de lectura en el navegador.
- **F3, el movimiento:** la ola llega y se asienta, la línea amarilla se dibuja, los títulos
  entran desenfocados (blur-in) y en cascada, la barra de avance se llena; en «Tema completado»,
  el sol del logo sale tras las olas. Una vez por pantalla y sesión, menos de 1 s, sin bloquear
  toques; con movimiento reducido, nada se mueve. **`expo-blur` aprobada** (en iOS `filter` no
  tiene `blur`: el desenfoque es un velo encima).

**Lo que no cambia:** el amarillo sigue siendo decorativo (nunca texto, icono ni único indicador)
y el rojo del manual no entra (`reference/03-ui/tokens.md` § Marca).

**Excepción a la del 17/9 (Atkinson en todo el producto):** Lexend entra en la app **solo en
títulos**. El motivo de aquella decisión eran las cifras sin ancho fijo (`apps/web/app/fonts/sans.ts`),
y un título no alinea cifras. Cifras, cuotas y avances siguen en Atkinson.

## 2026-11-29 — Push del chat como WhatsApp

**Decisión** (Jhonny, 29/11): los mensajes de un chat avisan como en WhatsApp. Cambia, solo para
`conversation_message`, «Fuera del horario de asesores no sale push» (27/11).

- **Cada mensaje** de la persona en un chat tomado es un push a quien lo atiende, si no tiene ese
  chat abierto. Antes, uno cada media hora por chat.
- **A cualquier hora.** El «No molestar» del teléfono decide.
- **Igual que antes:** el chat sin tomar avisa a todos al entrar en espera, y los recordatorios
  de 10 y 30 min (sin tomar o sin respuesta) salen en horario de asesores. La plantilla al
  WhatsApp del asesor sigue saliendo una vez por media hora y solo en horario.
- **La campana no se llena:** al abrir el chat, sus avisos quedan leídos.
- **Con la app abierta:** el aviso del chat que se está viendo no se muestra; el de otro chat
  sí, arriba, como en WhatsApp.

## 2026-11-29 — Entregas: validar antes de subir, y revisarlas y hacerlas desde la app

**Decisión** (Jhonny, 29/11), tras el caso del 28/11 (un tema de 23 enunciados que no se podía
entregar: 20 archivos subidos y ninguna entrega). Tres fases, cada una con su auditoría:

- **F1, servidor y web:** la entrega se valida antes de subir el archivo (`dryRun` en el mismo
  `POST`); el aviso `submission_received` sale también por push; hay lista de entregas de todas las
  cohortes y detalle por API, que la app necesita.
- **F2, app del equipo:** revisar entregas (aprobar o devolver). Entra el rol INSTRUCTOR.
- **F3, app del estudiante:** entregar la actividad. Aprobadas `expo-image-picker`,
  `expo-document-picker` y `expo-image-manipulator` (nativas: piden build nuevo). Para juntar
  varias fotos en un PDF, la app usa `pdf-lib` 1.17.1, la misma que ya usa la web.

**Sigue igual:** las 85 actividades se aprueban solas (`activityAutoApprove`); la revisión queda
lista para cuando se apague en alguna. El tope de enunciados es 100 (28/11).

## 2026-11-28 — Entregas de hasta 50 MB

**Decisión** (Jhonny, 28/11): el archivo de una entrega (actividad con archivo) sube de 20 MB a
50 MB (corregido el 29/11: no es un tope del plan; el proyecto está en Pro). Cambia
`MAX_BYTES.SUBMISSION` (`apps/web/lib/media/limits.ts`), que el formulario de entrega ya lee en vez de repetir el número,
y los textos de `messages/es-CO.json`. `plan/04-seguridad.md` al día.

- **Sigue igual:** imagen 10 MB, PDF 50 MB, audio 100 MB y los archivos del chat de WhatsApp,
  20 MB.
- **Fuera del código:** el límite global de Storage del proyecto («Global file size limit», en
  Storage Settings) tiene que ser de 50 MB o más; si no, Supabase rechaza la subida.

## 2026-11-28 — App: camino a producción

Plan completo, con el diagnóstico y las fuentes: «ALBA móvil — camino a producción»
(https://claude.ai/artifact/Wh5JgmXeQwi4YDDx9MBLaW). Cinco fases: estabilizar; navegación nativa
y chat; calidad y tiendas (1.0); equipo completo; M3.

**Decisión** (Jhonny, 28/11):

- **Estudiante:** Mi ruta · Calendario · Pagos · Perfil; los avisos, en una campana de Mi ruta
  (fase 2). Cambia lo decidido el mismo día en «Pestañas en la app».
- **Equipo:** se suma la pestaña Personas (fase 4).
- **Librerías aprobadas:** `@sentry/react-native`, `expo-updates`, `expo-splash-screen`,
  `expo-haptics` y `react-native-gesture-handler`; opcional, `expo-local-authentication`. Y
  `react-native-svg`, para los iconos que se mueven de Fluxus (aprobada el mismo día).
- **iOS sin modo tableta** en la 1.0.
- **Sin ambiente de pruebas:** se construye y se prueba contra producción.
- **Orden:** la 1.0 sale antes que Personas y que M3.
- **El job diario** pasa a las 7:00 de Bogotá, para que sus avisos lleguen por push.

**Abierto:** el pago en línea en iOS (regla 3.1.3 de Apple); la cuenta con que entra el revisor
de Apple; `react-native-keyboard-controller` para el chat (la pediría la entrada de chat de
Fluxus).

## 2026-11-28 — Pestañas en la app y push del estudiante

**Decisión** (Jhonny, 28/11):

- **Pestañas nativas** (`expo-router/native-tabs`), no una barra hecha con Fluxus: Fluxus no tiene
  barra inferior, y la del sistema trae la accesibilidad. `expo-symbols` (aprobada) da los iconos
  de Android.
- **Push del estudiante** de 7:00 a 21:00 de Bogotá; lo de la noche queda en la campana.
- **El WhatsApp al asesor sigue** además del push.
- **Preferencias:** las del sistema, un canal de Android por categoría. Sin tabla ni migración.

## 2026-11-27 — Notificaciones push: sobre la campana, con Expo

**Decisión** (Jhonny, 27/11): la app avisa con push al equipo de los mensajes y las solicitudes.

- **El aviso de la campana es la fuente de verdad.** Un push es su entrega a un teléfono: nace
  en `notify`, con su `dedupeKey`, y no hay push sin aviso.
- **Servicio de push de Expo, llamado con `fetch`.** Sin proveedor de notificaciones ni cola
  nueva: las entregas son una tabla, se envían al crear el aviso y el cron de cada minuto
  reintenta y lee los recibos.
- **Pantalla bloqueada:** el nombre y el inicio del mensaje, como la campana.
- **Fuera del horario de asesores no sale push,** como el WhatsApp de hoy.
- **La app tendrá su pantalla de Solicitudes:** el toque no puede acabar en un login de la web.
- **`expo-notifications`** en la app.

**Por qué**: la campana, la deduplicación y los roles ya existen (27 tipos, 28 llamadas); faltaban
los teléfonos y el reintento. Un proveedor (Knock, Novu, Courier) cabe en su plan gratis, pero
suma otro tercero con datos de estudiantes para resolver lo que aquí son dos tablas.

**Schema**: `PushDevice` y `PushDelivery` (migración `20261127020000_push`).

**Descartado**: web push (en iPhone exige instalar la web en la pantalla de inicio; la app ya lo
cubre); una cola aparte (pgmq, Inngest, QStash) para este volumen; push de madrugada.

**Pendiente**: la app y sus credenciales (FCM, APNs, proyecto de EAS); preferencias por
categoría; que el WhatsApp al asesor pase a ser el respaldo del push; los avisos del estudiante.

## 2026-11-24 — Programa de pago: el adulto no ve nada hasta que se habilita, tema por tema

**Decisión** (cliente vía Jhonny, 24/11): en un programa de pago, un adulto matriculado ve el
curso en su lista pero ningún tema abierto, tampoco el primer componente. Operación abre desde la
ficha de la matrícula el componente entero (como hasta ahora, o al pagar su cuota) o **tema por
tema** (`EnrollmentLesson`). El examen de un tema se abre con él.

- **Solo adultos**: un menor sigue con el primer componente abierto (§2 de acceso-y-cartera).
  Programas gratis y la vista de estudiante, igual que antes.
- **Aplica aunque la cohorte sea de progresión libre**: en `FREE` la habilitación no se miraba.
- **Lo empezado no se cierra**: un tema con avance, o un examen ya presentado, sigue abierto.
- Lo bloqueado por el componente deja de bloquear por secuencia lo que viene después: nadie puede
  completarlo.

**Por qué**: con el primer componente abierto por defecto, un adulto podía recorrer y terminar
la etapa sin haber pagado nada.

**Schema**: tabla nueva `EnrollmentLesson` (migración `20261124000000_enrollment_lesson`, con RLS).

**Descartado**: cerrar también a los menores; quitar lo ya empezado a quien lo tenía abierto.

## 2026-11-22 — El chat, más amable: retomar, avance, horario y encuesta

**Decisión** (Jhonny, 22/11: «haz 1, 2, 3, 4, 5 para asesores si no bot 24/7, 6, 7, 9»):

1. **Retomar lo que quedó a medias** (`nudges.service.ts`, con el cron de cada minuto): un
   formulario quieto hora y media recibe un solo «¿Seguimos, Laura? Te falta 1 dato» con
   «Continuar» y «Cancelar»; la cuenta creada por el chat sin confirmar, a las 2 horas, «¿Pudiste
   confirmar tu correo?» con «Reenviar correo». Siempre dentro de las 24 h, sin plantilla.
2. **Avance y nombre**: cada pregunta lleva «2 de 4» y, al saber el nombre, «Mucho gusto, Laura 👋».
   El acudiente cuenta solo cuando ya dijo que es menor, para que el total no cambie.
3. **Audios, fotos y archivos** fuera de un formulario: «todavía no puedo escucharlos» y la opción
   de una persona.
4. **Leído y «escribiendo…»**: cada mensaje que contesta el bot se marca leído con el indicador de
   escritura de la Cloud API.
5. **Horario de asesores** (`facts.ts`, **PROPUESTA por confirmar**: lunes a sábado, 8:00 a 18:00,
   Bogotá). El bot atiende 24/7; fuera del horario, «Hablar con asesor» y el fin de un formulario
   lo dicen, y la fila no manda recordatorios de «pronto».
6. **Más tolerante**: fechas como «31 de diciembre de 1990», «31 dic 90» o «1990-12-31», y
   «¿Quisiste decir laura@gmail.com?» ante dominios mal escritos.
7. **Mensajes cortos**: el precio en dos líneas con «Ver detalle»; la bienvenida, más corta.
8. **Encuesta al cerrar** (el 9 de la lista; el 8, prueba social, espera datos reales): «¿Cómo te atendimos hoy?» con 😀 😐 😕; la nota se audita como
   `conversation.rated` con quién atendió, y no reabre el bot.

**Pendiente**: confirmar el horario; mostrar las notas de la encuesta en algún tablero.

## 2026-11-22 — El bot recibe, orienta y crea la cuenta

**Decisión** (Jhonny, 22/11, tras la auditoría de marketing y producto):

- **Primer contacto**: los botones de WhatsApp de la web ya no abren con «quiero información»
  (que el bot leía como «programas» y respondía con el precio) ni con «grado ___». Dicen «Hola 👋
  Quiero terminar mi bachillerato…» y el bot responde con una bienvenida (100 % virtual, a tu
  ritmo, tutores) y tres caminos: precios, crear la cuenta, asesor.
- **Sin respuestas sin salida**: cada respuesta termina con botones del siguiente paso; el saludo
  son tres botones y «Más opciones» abre la lista. La segunda vez seguida que no entiende ofrece
  una persona. Reconoce pagos y cuotas, duración, ICFES, «¿es virtual?» y los saludos.
- **Textos**: «etapas» de cara al estudiante (como la plataforma, 20/11); sin «fecha de grado: por
  definir»; «¿cómo funciona?» en positivo. Mientras espera asesor: un recordatorio a los 10
  minutos y la propuesta del correo a los 20 (antes, tres en 9 minutos).
- **Inscripción**: no pregunta el teléfono (es el de WhatsApp, corregible en el resumen); pregunta
  el último grado aprobado y si es mayor de edad, y el acudiente solo si es menor.
- **Crear la cuenta por el chat** («Crear mi cuenta»): autorización de datos → ¿mayor de edad? →
  nombre y apellido → correo → fecha de nacimiento → resumen. Se crea la ficha con rol de
  estudiante, se matricula en la introducción (como `/registro`) y le llega «Confirma tu correo»
  (la invitación de siempre: el enlace prueba el correo); en esa página acepta la política y crea
  su contraseña. Por WhatsApp no viajan ni contraseña ni número de documento. Un menor no deja
  más datos: se le envía a `/registro` con su acudiente y lo que escribió desde la autorización se
  borra del hilo («[Dato retirado: menor de edad]»). Un correo ya registrado no crea nada (con
  cuenta: entrar o recuperar; sin cuenta: pasa a un asesor); si el correo no sale, tampoco se le
  dice que salió: pasa a un asesor.

**Pendiente**: «¿El título es válido?» sigue sin el número de resolución hasta la validación
jurídica; el origen de cada chat (qué botón de la web) no se guarda todavía.

**Schema**: `ConversationIntake.ACCOUNT` (misma migración `20261122000000_message_reply_buttons`).

## 2026-11-22 — La bandeja responde a la manera de cada canal

**Decisión** (Jhonny, 22/11: «si es por WhatsApp, responder de la manera que WhatsApp reconoce y
muestra»): en `/mensajes`, las opciones de respuesta salen de lo que admite el canal
(`features/messaging/channels.ts`). En WhatsApp:

- **Formato**: barra de negrita, cursiva, tachado, monoespacio, lista y cita con la sintaxis de
  WhatsApp (`*…*`, `_…_`, `~…~`, ` ``` `, `- `, `> `), vista previa, y el hilo pinta ese formato
  como lo ve la persona.
- **Responder citando**: «Responder» en cada mensaje suyo; sale con `context.message_id` y WhatsApp
  lo muestra encima. Si ella cita uno, el hilo también lo muestra.
- **Botones de respuesta**: hasta 3, de 20 caracteres; su elección llega al chat como su mensaje.
- **Fuera de las 24 h**: «Enviar plantilla para retomar» con `WHATSAPP_TEMPLATE_FOLLOW_UP`
  (`{{1}}` nombre), una por día y auditada (`conversation.follow_up_sent`). Sin la variable, queda
  el aviso de siempre.

Otro canal (Instagram, …) es una entrada nueva en `channels.ts`; hoy `MessagingChannel` solo
tiene `WHATSAPP`.

**Schema**: `ConversationMessage.replyToId` y `ConversationMessage.buttons` (migración
`20261122000000_message_reply_buttons`).

## 2026-11-23 — Seguridad y SEO: límites en auth y «validar bachillerato»

**Decisión** (Jhonny, 23/11: «seguridad y SEO experto»; búsquedas objetivo: bachillerato virtual y
validar bachillerato). **SEO**: página `/validar-bachillerato` (examen del ICFES frente a ciclos,
con datos de icfes.gov.co: mayores de 18, misma estructura que Saber 11, aprueba con 30 puntos,
dos convocatorias al año) enlazada desde ciclos y Bogotá; las páginas de contenido repiten la
imagen social del sitio, que se perdía al definir `openGraph` (`lib/seo/page-metadata.ts`).
**Seguridad**: login (por IP y correo), recuperar contraseña, enlace mágico y «pedir invitación
nueva» cortan con 429 (`enforceRateLimit`, en memoria y por instancia). El WAF de Vercel que
suponía plan/03 no tiene reglas: queda propuesto, igual que `CRON_SECRET`.
**Posicionamiento** (mismo día): `/cuanto-cuesta-el-bachillerato` con los precios de la plataforma
(los mismos del bot, `facts.service.ts`) y `/quienes-somos` con razón social y NIT de
`/admin/institucion` (sin ellos, esas líneas no salen; con ellos van también en `legalName` y
`taxID`). El copy de `sitePages` admite `{clave}` (`fillCopy`): un texto con un dato vacío no se
muestra. Las reseñas de Google van al Perfil de Empresa solo si la sede atiende en persona.

## 2026-11-23 — Solicitud de matrícula: aviso también por WhatsApp

**Decisión** (Jhonny, 23/11): además del aviso en la plataforma, cada solicitud de matrícula nueva
llega por WhatsApp a los teléfonos de quienes atienden (`whatsappAgentPhones`), con la plantilla
`WHATSAPP_TEMPLATE_NEW_REQUEST` (`requests.service.ts`, `alertAgentsOfEnrollRequest`). Una
solicitud repetida no avisa otra vez. Un envío fallido queda en el log y no rompe la solicitud.

## 2026-11-23 — Registro: 16 años o más

**Decisión** (Jhonny, 23/11: «normalmente debería ser así»): el registro público rechaza a quien
tiene menos de 16 años (`MIN_STUDENT_AGE`, `features/auth/age.ts`), en el servidor antes de crear
la cuenta y en el formulario; es la edad que publican `/requisitos` y el bot. De 16 a 17 sigue
igual: cuenta, Introducción gratis y acudiente para lo de pago. Las cohortes gratuitas abiertas
se siguen tomando solas desde el catálogo (`selfEnroll`). El chat no guarda datos de menores:
los manda a `/registro`.

## 2026-11-23 — Vercel Web Analytics

**Decisión** (Jhonny, 23/11): visitas con Vercel Web Analytics (`@vercel/analytics`, en
`app/layout.tsx` vía `lib/observability/web-analytics.tsx`). Sin cookies y por el mismo dominio,
así que la CSP no cambia. Antes de enviar, la URL pierde la consulta, el fragmento y el token de
`/invitacion/[token]`. Hay que activarlo en el proyecto de Vercel (pestaña Analytics).

## 2026-11-23 — El certificado de estudios es de un estudiante, y preguntar no abre formularios

**Decisión** (Jhonny, 23/11: «hay gente que solo quiere preguntar»; «los certificados deben estar
ligados a un estudiante existente»): en WhatsApp, «Certificados» (lista o texto) informa precio y
plazo con [Pedir certificado · Hablar con asesor · Más opciones]; el formulario solo empieza con
«Pedir certificado» y solo si el chat está enlazado a una persona con rol de estudiante (el número
coincide con su ficha). Entonces ya no pregunta el nombre: solo lugar de expedición y motivo. Si
no está enlazado, lo manda a `/aprender/certificados` o a un asesor. En la plataforma,
`/aprender/certificados` tiene «Pedir certificado de estudios» (lugar de expedición y motivo):
audita `study_certificate.requested` en la persona y avisa a operación y administración con
enlace a la ficha, uno por persona y día (`POST /api/learn/certificates/request`).

**Por qué**: el chat no puede pedir el número de documento (política de WhatsApp), así que el
pedido se liga por el número enlazado o por la sesión; un pedido de alguien sin identificar no
sirve para expedir nada.

**Sin schema**: es un aviso, como «Reportar un problema». Si hace falta seguir el estado
(pagado, en trámite, enviado), el siguiente paso es un `AccessRequestKind` nuevo.

## 2026-11-20 — Etapas por cuota: una cuota puede abrir componentes al quedar pagada

**Decisión** (Jhonny, 20/11): al crear el plan de pagos, operación elige qué componentes abre cada
cuota («una etapa por cuota», «todo con la primera», «nada automático» o a mano, cuota por cuota).
Cuando la cuota queda `PAID`, esos componentes se habilitan solos (`EnrollmentModule`, auditado
como `enrollment_module.unlock` con `reason: installment_paid`) y el estudiante recibe
`module_unlocked`. Un componente con cuota queda bloqueado hasta ese pago **aunque sea el primero
de la ruta**; habilitar a mano sigue existiendo (becas, acuerdos).

**Límites**: nunca aplica a una matrícula de menor (`isMinorAtEnrollment`): ni se guarda ni se lee.
No es suspensión por mora: una cuota vencida no cierra lo ya abierto, y anular un pago tampoco. Lo
que el estudiante ya había empezado al crear el plan queda habilitado. El formulario propone «nada
automático»: activarlo es una decisión de operación, plan por plan.

**Por qué**: un adulto matriculado terminaba su primer componente sin pagar, y abrir los siguientes
«cuando hay pago» era práctica de operación, a mano. **Pendiente de Jhonny**: la validación jurídica
para adultos que pide `acceso-y-cartera.md` §2; la regla 1 de `CLAUDE.md` no se tocó.

**Schema**: `Installment.unlockModuleIds` (migración `20261120000000_installment_unlock_modules`).

**Pantallas del estudiante** (mismo día, tras la auditoría de UX): la barra queda en tres destinos
—Inicio, Mi ruta (`/aprender/ruta`), Mis pagos— más Resultados cuando hay; Calendario y Biblioteca
pasan al menú de la persona. El catálogo sale del inicio a `/aprender/catalogo` (el inicio lo enlaza;
sin matrícula sigue ahí, porque elegir curso es lo que toca). En la ruta, el componente bloqueado
dice con qué cuota se abre y ofrece pagar en vez de «pedir»; los bloqueados de más adelante van en
una sola fila. Inicio y Mis pagos dicen qué abre la próxima cuota. Vocabulario (Jhonny, 20/11:
«ve con ambas»): de cara al estudiante y al acudiente el componente se llama «etapa» (ruta, catálogo,
exámenes, encuesta, registro, acudientes, portada). El equipo sigue diciendo «componente», y las
constancias también (Jhonny, 20/11): `learn.certificates.*` y `certificatePublic` dicen «componente».

## 2026-11-19 — Imágenes en el contenido: dónde, quién las hace y el visor

**Decisión** (Jhonny, 19/11: «verifica dónde podemos agregar imágenes… o si puedes hacer todo tú,
mucho mejor. Las imágenes pueden estar en un componente viewer»):

- Auditoría de los 50 temas: 71 lugares, 43 de prioridad alta, en
  `packages/scripts/seed/contenido/IMAGENES.md`. Solo donde la imagen explica (una forma, un
  lugar, un proceso, una gráfica); nada de adorno.
- Mezcla (Jhonny, 19/11: «que sean más realistas, profesionales y con la marca»; aprobado tras
  comparar el piloto): donde el realismo ayuda (29 lugares), la ilustración la genera OpenAI sin
  ningún texto y con la paleta de la marca, y Claude pone los rótulos en SVG con Lexend. Gráficas,
  mapas y esquemas abstractos (37) siguen en SVG propio. Todo se sube como WebP (la plataforma no
  acepta SVG); fuentes en `contenido/imagenes/<componente>/`. Ni fotos ni retratos de personas
  reales, ni imágenes de sitios web sin licencia.
- La llave de OpenAI no entra en el repo ni en la app: Jhonny corre `generar.mjs` en su terminal
  con la llave del llavero de su Mac.
- Piloto: cinco imágenes de Fundamentos (célula, fotosíntesis, capas de la Tierra, proceso
  comunicativo, 3/4). Entran por el editor de cada tema.
- Visor: toda imagen del contenido se abre a pantalla completa con zoom (`VisorImagen`).

## 2026-11-19 — Escenas en todos los temas: tres tipos nuevos y piloto en Fundamentos

**Decisión** (Jhonny, 19/11): las explicaciones animadas van dentro del contenido, como escenas,
y no como video ni GIF en cada tema; el video queda para el repaso al final del tema (18/11).
Mermaid se descartó como motor: sus estilos en línea chocan con la CSP (`style-src` con nonce),
no anima y en el teléfono encoge el texto.

- Tres tipos nuevos sobre la misma lista en Markdown: `conceptos` (una tarjeta por idea),
  `comparar` (2 o 3 columnas, cada punto con su sublista) y `mapa` (el título es la raíz, los
  puntos las ramas, las sublistas las hojas). Con `pasos`, `ciclo` y `linea` son seis.
- Piloto en los 8 temas de Fundamentos (18 escenas). Regla: una escena reorganiza texto que ya
  está en el tema; no agrega afirmaciones. Lo que se tocó queda en
  `seed/contenido/bachillerato/fundamentos/AUDITORIA.md` («Escenas (19/11)»).
- El seed no reescribe temas ya cargados: en una base con Fundamentos, el Markdown nuevo entra
  por el editor (versiona). Los otros componentes siguen cuando el piloto esté revisado.

## 2026-11-19 — Auditoría antes del push: chats sin atender, estados de carga y base de SEO

**Decisión** (Jhonny, 19/11, tras la auditoría general):

- **Chats sin atender**: una conversación que espera asesor más de 24 horas desde su último
  mensaje se cierra sola (ya no se le puede escribir por WhatsApp) y la bandeja la muestra como
  «Sin atender» en Cerrados. Lo hace el job de cada minuto (`waiting.service.ts`).
- **La bandeja se refresca solo cuando hay algo nuevo**: consulta una huella barata
  (`/api/conversations/pulse`) en vez de pedir la página entera cada 6 segundos.
- **Estados de carga**: `loading.tsx` en estudiante, gestión y familia.
- **Seguridad en la base** (avisos de Supabase): `search_path` fijo en `reject_mutation`,
  `next_code` y `assign_code`, y `rls_auto_enable` sin permiso de ejecución pública (migración
  `20261119010000_function_hardening`).
- **SEO**: registro de páginas, metadata, datos estructurados y los cinco pilares de la fase 1
  (`plan/13-seo.md`, «Estado (19/11/2026)»). El copy espera la revisión de Kris.

**No se hizo, a propósito**: validar la sesión una sola vez por página (cambiaría cuándo deja de
valer una sesión cerrada desde otro dispositivo; se decide aparte) y volver estática la portada
(incompatible con la política de contenido con nonce).

## 2026-11-18 — Bold reemplaza a Wompi; un video de repaso al final de cada tema

**Pagos** (Jhonny, 18/11): el pago en línea es con Bold, la cuenta «Colombia Estudia» del panel de
Bold. «Pagar en línea» crea un link de pago por API por lo pendiente de la cuota (un solo pago,
vence en 24 h) y lleva al estudiante o al acudiente a él. El webhook `/api/webhooks/bold`, firmado
con `x-bold-signature`, registra el pago y lo confirma si el monto cuadra; uno distinto queda sin
confirmar y avisa a operación, y una anulación de Bold también avisa (el pago se anula a mano en
cartera). El job diario concilia con la consulta de notificaciones de Bold. Wompi se retira
(`lib/billing/wompi.ts` y su webhook se borraron). Primera fase: cuotas del plan de pago y, después,
certificados pedidos por WhatsApp (el asesor genera el link y el bot lo envía; Bold no manda
WhatsApp).

**19/11 — integración completa** (Jhonny): cada link queda en `PaymentLink` (migración
`20261119000000_payment_link`) y un pago solo se registra cuando Bold dice que el link está
pagado. Eso se le pregunta al volver del pago (la cuota sale pagada en esa misma carga, sin
esperar el webhook, que puede tardar 10 minutos), al llegar el webhook —que ya no se cree, solo
dispara la consulta— y en el job diario, que recupera un webhook perdido. El paso del link a
`PAID` hace que se registre una sola vez. Un link vigente se reutiliza en vez de crear otro. El
modo de pruebas (`BOLD_SANDBOX`) se ignora en producción, porque en pruebas Bold firma con llave
vacía. Los casos, uno por uno, en `reference/06-external-integrations/README.md`.

**Correo o chat** (mismo día): el link de «Pagar en línea» vence en 1 hora y Bold ya no manda
correo por él; el que se pide por correo («Enviarme el link al correo» en la cuenta) o el que
envía el asesor desde una conversación de WhatsApp («Enviar al correo» o «Dejar en el chat»,
con `billing.manage` y solo quien tomó el chat) vence en 24 horas. Desde la conversación se
cobra la próxima cuota de la persona enlazada; los certificados siguen sin cobro en línea. Bold
no deja cancelar un link: por eso la vigencia corta. El webhook sigue respondiendo después de
consultar a Bold, aunque pase de los 2 segundos que Bold pide: un reintento de más es preferible
a perder el reintento cuando algo falla.

**Falta para encenderlo**: poner `BOLD_API_KEY` y `BOLD_SECRET_KEY` de producción en Vercel,
desplegar y registrar el webhook. La unidad de `expiration_date` (nanosegundos) quedó comprobada
el 19/11 con `packages/scripts/bold/check.mjs` y la llave de pruebas.

**Repasos** (mismo día): el video de repaso va como último paso de cada tema del taller, después
de sus actividades: un tema «Repaso: <tema>» con el video, que se completa al verlo (90 %) o al
leer la transcripción. Videos de ≈1 min con entrada y cierre de marca, hechos con plantillas por
tipo de escena (`videos/repasos/`, un guion JSON por tema; voces de ElevenLabs). Piloto: La
célula. Reemplaza el repaso por componente del 14/11. Voz (19/11): `JcWDFG8DiES2OzGhZJUJ` de ElevenLabs.
Imágenes (20/11): donde la voz describe una ilustración del tema, la escena la muestra y se acerca
a cada parte cuando la nombra (escena `imagen`), con la misma imagen que el estudiante ve en el tema.

## 2026-11-14 — El bot de WhatsApp responde lo que hoy contesta el asesor

**Decisión** (Jhonny, 14/11, con los mensajes de Kris del 13/11): el menú tiene nueve opciones
—programa y precios, probar gratis, inscribirme, requisitos, certificados, validez del título,
sede, soporte y asesor— y el bot reconoce las preguntas escritas a mano más comunes
(`intentFor`). Cada intención que reconoce queda en el log (`whatsapp-intent`). Solo en el chat se
permiten emojis.

**Precios desde la plataforma**: el número de componentes y el precio por componente salen del
Bachillerato pagado (`ProgramPrice` vigente, `PER_MODULE`), guardados 10 minutos
(`features/messaging/server/facts.service.ts`). Derechos de grado ($350.000), certificado
($11.000, 3 días hábiles), edad mínima (16 años) y duración (6 meses) siguen en `DEFAULT_FACTS`
(`features/messaging/facts.ts`) porque la plataforma aún no los tiene; si la consulta falla, el bot
responde con esos valores. La fecha de grado queda «por definir». «Probar gratis» dice si el módulo
de introducción se abre solo o lo habilita un asesor, según exista la cohorte de introducción.

**Datos por el chat** (auditoría del 14/11): «Inscribirme» y «Certificados» primero piden la
autorización de tratamiento de datos (Ley 1581, con el enlace a la política de la institución); sin
ella no se pide nada. Luego una pregunta a la vez con validación, un resumen para confirmar y
«Corregir» para cambiar un campo (`features/messaging/intake.ts`; `cancelar` sale). El chat **no**
pide número de documento: la política de WhatsApp Business no lo permite; el documento se pide en
`/registro` (tipo y número; uno ya registrado no se registra otra vez). Al terminar, la
conversación pasa a la bandeja con los datos y la fecha de la autorización, y quien tenga
`people.manage` puede crear la persona desde ahí (o se enlaza la que ya tiene ese correo).

**Espera de asesor**: si nadie toma el chat, el bot escribe cada 3 minutos, hasta 3 veces, y luego
propone escribir al correo de soporte (`/api/jobs/waiting-chats`, cada minuto; requiere el plan Pro
de Vercel). **Retención**: el job diario borra las conversaciones sin persona enlazada después de 12
meses sin mensajes.

**Contenido** (mismo día): las lecciones pueden llevar escenas animadas en lugar de listas largas,
`:::escena{tipo="pasos|ciclo|linea" titulo="…"}` con una lista de 2 a 8 puntos; respetan
«reducir movimiento». Piloto: la historia de la célula en Fundamentos. Los videos de repaso van
por tema desde el 18/11 (ver esa entrada).

**Schema**: `Conversation.intakeKind`, `intakeStep`, `intake`, `waitingReminders` (migración
`20261114000000_conversation_intake`).

**Pendiente**: derechos de grado, certificados y fecha de grado en la plataforma, y el cobro del
certificado con Wompi.

## 2026-11-05 — Perder un examen con todos los intentos detiene la ruta; otra oportunidad por WhatsApp

**Decisión** (Kris, 4/11; aprobada por Jhonny el 5/11): si el estudiante usa todos los intentos sin
aprobar, el cuestionario **no** cuenta como hecho y no puede seguir al siguiente paso. La pantalla
del examen y la del resultado le dicen que pida otra oportunidad: el botón deja una solicitud
`ATTEMPT` en `/solicitudes` y abre WhatsApp, al número del negocio, con el código de la solicitud
ya escrito. Operación pulsa «Dar otra oportunidad»: la solicitud queda hecha, eso suma un intento a
ese examen, se audita (`access_request.attempt_granted`) y al estudiante se le avisa en la
plataforma y por WhatsApp (libre si escribió en las últimas 24 h; después, con la plantilla
`WHATSAPP_TEMPLATE_ATTEMPT_GRANTED`). Reemplaza la regla del 8/10 de que agotar los intentos
completaba el cuestionario.

**Por qué**: da seriedad al proceso y deja ver cuánto se esfuerza cada estudiante en aprobar. El
riesgo es que un bloqueo sin respuesta haga abandonar: por eso el pedido llega a la bandeja y al
WhatsApp del asesor en el mismo clic.

**WhatsApp Cloud API**: webhook `/api/webhooks/whatsapp` (reto con `WHATSAPP_VERIFY_TOKEN`, firma
`X-Hub-Signature-256` con `WHATSAPP_APP_SECRET`). Un mensaje con el código de una solicitud abierta
guarda desde qué WhatsApp escribió y le confirma que se recibió; sin código no hace nada (lo
atiende el asesor). Sin las variables, todo sigue funcionando con el aviso de la plataforma y el
enlace `wa.me`.

**Mismo día** (Kris): las actividades con preguntas se pueden resolver en una hoja y subir una foto
o un escaneo en lugar de escribir cada respuesta; la pantalla y la barra del pie lo dicen.

**Schema**: `AccessRequestKind.ATTEMPT`; `AccessRequest.assessmentAssignmentId`, `whatsappId`,
`whatsappAt`; el índice de «una abierta» incluye el examen (migración
`20261105000000_access_request_attempt`).

**Pendiente**: dar otra oportunidad desde la ficha de la matrícula sin que el estudiante la pida.

## 2026-11-04 — Al matricular se eligen los componentes abiertos

**Qué** (Jhonny, 4/11): quien matricula, desde una solicitud o desde la cohorte, decide si abre solo
el componente de entrada (el pedido) o también otros posteriores. La hoja de matrícula lista los
componentes después del de entrada con casillas, «Marcar todos» y «Ninguno»; desde una solicitud
vienen marcados los demás componentes que la misma persona pidió en esa cohorte. Solo en
progresión LINEAR (en FREE todo está abierto). Cada componente queda como habilitado por quien
matriculó, con su `AuditLog enrollment_module.unlock` (`reason: enrollment`), y se puede bloquear
después desde la ficha de la matrícula. Sin cambios de schema.

## 2026-11-04 — El avance de cada persona, en Personas y en un embudo de registros

**Qué** (Jhonny, 4/11): el equipo ve el progreso de las personas sin abrir cohorte por cohorte.

- `/personas`: columna «Avance» con la matrícula principal (la activa más reciente): componente en
  curso («Componente 3 de 10»), porcentaje de temas, última actividad y «En riesgo». Filtro
  «Origen: Se registró» y orden «Menos avance» (en memoria, hasta 2000 personas; un estudiante
  sin matrícula va primero y quien no es estudiante, al final).
- Ficha de la persona: el mismo resumen por matrícula, con cuestionarios y lo marcado a mano.
- `/personas/registros`: quién se registró en el periodo (7, 30, 90 días o todo) y cuántos
  empezaron y terminaron la Introducción, pidieron un componente o se matricularon en un programa
  de pago. Cada paso se cuenta por separado.

**Reglas**: las de `/cohortes/[id]/avance` (`progressByEnrollment`): porcentaje solo con evidencia,
lo asignado desde el componente de entrada, «en riesgo» a los 14 días sin `LearningEvent`. Sin
matrículas de prueba. «Se registró» sale del `AuditLog person.registered`; la Introducción es
cualquier programa gratuito. Sin cambios de schema.

## 2026-11-01 — La solicitud de matrícula se ve por componente; Fundamentos vuelve como componente 1

**Qué**: en el catálogo, «Solicitado» se marca solo en el componente pedido, no en todos los de la
cohorte. El aviso del grupo nombra los componentes pedidos. La solicitud ya se guardaba por
componente (`AccessRequest.moduleId`); lo que fallaba era la vista, que la buscaba por cohorte
(`listMyPendingRequests` → `pendingEnrollKey(cohortId, moduleId)`). Al matricular se siguen
cerrando todas las solicitudes del programa.

El Bachillerato tiene 10 componentes más la Introducción (sin número): Fundamentos es el
componente 1, como en el documento maestro del cliente.

**Por qué**: Jhonny, 1/11: pedir el componente 5 marcaba todos como solicitados. Y el cliente
confirma 10 componentes; el 11/10 se había tomado la Introducción por el componente 1.

## 2026-10-31 — Vista de estudiante para administración, con matrícula de prueba reiniciable

**Decisión** (Jhonny, 31/10): un administrador (`institution.manage`) abre «Ver como estudiante»
desde «Gestión» de la cohorte o desde el constructor del programa (eligiendo cohorte) y recorre
la ruta de esa cohorte —mismas versiones, mismo orden, mismo cierre— con una matrícula de prueba
(`Enrollment.isPreview`, migración `20261031000000_enrollment_preview`). Una franja en el área
del estudiante dice que es una prueba y ofrece «Reiniciar» y «Salir».

**Reglas en la vista**: todo abierto, sin secuencia, fechas ni habilitación de componentes;
abrir un tema lo completa (sin espera de lectura); las actividades se aprueban al enviarlas;
los cuestionarios no tienen límite de intentos ni reloj, la revisión es completa y basta con
presentarlos para que cuenten como hechos; la encuesta se llena pero no cuenta ni avisa.

**Fuera de todo**: listados y conteos de cohortes y personas, avance y CSV, aliados, bandejas
de actividades y opiniones, inicio, cartera y planes, reporte de inclusión, invitaciones en
lote, recordatorios de sesiones, constancias (no se emiten ni cierran la matrícula) y avisos al
personal. Reportar un problema del contenido sí avisa: es un reporte real.

**Descartado**: una vista sin guardar nada (no permitiría ver el cierre ni la encuesta); dar la
membresía `STUDENT` al administrador.

**Tras la auditoría (31/10)**: la franja va en cada página con la matrícula en pantalla (curso,
tema, examen, intento, encuesta), no la última abierta; quien solo tiene vistas no ve el
catálogo (inscribirse lo matricularía de verdad); la vista deja de dar capacidades si la persona
pierde `institution.manage`; las rutas del personal por `enrollmentId` (retiro, prórroga,
componentes, PIAR, marcar un tema) responden `NOT_FOUND` con una vista; reabrir por versión nueva
la reabre pero no la cuenta ni le avisa.

**Límites conocidos**: con una vista en una cohorte no se puede matricular de verdad a esa misma
persona ahí (`@@unique([studentId, cohortId])`) y la vista no se elimina, solo se reinicia;
reiniciar mientras se entrega un intento en otra pestaña puede fallar (la nota nueva apunta al
intento) y se reintenta; el panel de actividad de `/aprender` conserva los días de la vista
(`LearningEvent` es append-only) y los archivos de entregas borradas quedan para el barrido de
medios.

**19/11** (Jhonny): en la vista se sigue al paso siguiente sin presentar el examen ni enviar la
actividad. La barra del pie del tema muestra siempre «Siguiente» (la actividad sigue en la
página) y el examen lleva su propia barra con anterior y siguiente. El estudiante no cambia.

## 2026-10-11 — Una encuesta corta al terminar cada componente, recomendada y con nombre

**Decisión** (Jhonny, 11/10): al terminar un componente se invita a una encuesta de cuatro
medidores de 1 a 5 —talleres útiles, entendió los temas, actividades claras, atención del tutor y
por WhatsApp (con «No la necesité»)— y un campo de recomendaciones opcional. Es **recomendada**:
no condiciona «Pedir que lo habiliten» ni la habilitación de operación. **Con nombre**, para poder
escribirle a quien dice que no entendió; una nota de 2 o menos avisa a operación y administración.
Formulario conversacional (experiencia §4); el equipo lo lee en `/cohortes/[cohortId]/opiniones`.

**Por qué**: detectar fallas del contenido y de la atención componente a componente y corregir con
calma. Obligatoria habría dado respuestas de trámite (todo 5 para pasar).

**Schema**: tabla nueva `ModuleFeedback` (migración `20261011000000_module_feedback`), una por
matrícula y componente, con `CHECK` de 1 a 5 y RLS como el resto. La política de datos suma la
finalidad (sección 4).

**Descartado**: obligatoria; anónima; preguntas editables desde el admin (mismas para todos los
componentes, para poder comparar).

## 2026-10-08 — Un cuestionario se completa al aprobar o al agotar los intentos — **SUPERADA el 5/11** en lo de agotar los intentos

**Decisión** (Jhonny, 8/10): perder un intento con más intentos por delante **no** deja seguir al
siguiente paso; el cuestionario cuenta como hecho cuando se aprueba o cuando se usaron todos los
intentos (con el PIAR, los extra también), y entonces se sigue aunque no se apruebe (cliente,
3/10). La pantalla del resultado: al aprobar, un momento de éxito (el sol de la marca con su
check), «Aprender es avanzar» y «Seguir con el siguiente paso», que lleva al paso siguiente de la
ruta; al no aprobar, sin rojo, una respiración en calma, «Aprender es avanzar» y «Intentar de
nuevo» (o «Continuar el intento» si hay uno abierto); sin intentos, la misma calma y el botón de
seguir. Las respuestas correctas de un intento no se muestran mientras el último sigue abierto.

**Por qué**: si perder ya contaba como hecho, el segundo intento era opcional y el estudiante
podía saltarse el cuestionario. Y enseñar las respuestas del intento 1 con el 2 abierto las
regalaba.

## 2026-10-08 — Precios: se corrigen si nadie los usa; las fechas son días de Bogotá

**Decisión** (revisión del flujo de precios pedida por Jhonny, 8/10): un precio que ningún plan
de pagos referencia se **edita o se borra** (borrar deja la fila en la auditoría); uno que ya usa
algún plan sigue la regla del 25/9: se archiva y se crea otro con la fecha desde la que aplica.
Cambiar el precio en el tiempo no exige archivar: el nuevo, desde su fecha, **reemplaza** al
anterior para los mismos grados, y la lista lo dice (Se cobra / Programado / Reemplazado /
Vencido). Un programa gratuito no lleva precio. Dos precios para los mismos grados desde el mismo
día se rechazan.

**Por qué**: la regla «no se edita ni se borra» existía por los planes que lo referencian; sin
planes, solo dejaba basura archivada por cada error de digitación. Y «vigente hasta el 31» tiene
que incluir el 31 en Colombia (reference/04-business-logic/acceso-y-cartera.md:98), no terminar
a las 7 p. m. del 30.

## 2026-10-06 — El estudiante pide; operación resuelve desde una bandeja

**Decisión** (Jhonny, 6/10, aprobada la propuesta del lado del admin): lo que el estudiante
necesita de operación se pide desde `/aprender` y queda como solicitud (`AccessRequest`), no como
un mensaje por fuera:

- **Inscribirse en un curso de pago** («Quiero inscribirme» en la tarjeta del componente). El
  catálogo lista **componentes**, agrupados por su programa, y cada tarjeta dice de cuál hace
  parte y en qué lugar («Componente 1 de 2»), sus talleres y su carga (Jhonny, 7/10; el 6/10 se
  había probado una tarjeta por programa). Pedido el programa, el grupo lo dice una vez y las
  tarjetas dejan de ofrecer el botón. La lista también muestra los cursos donde la persona ya
  está, marcados «En curso» (con «Ir a mi ruta») o «Terminado», para que el catálogo sea el mapa
  completo de lo que ofrece la institución (Jhonny, 7/10: la Introducción, como gratis); los
  retirados no.

- **Habilitar el siguiente componente** («Pedir que lo habiliten» en el héroe y en la ruta, solo
  en el siguiente bloqueado).

Operación las ve en `/solicitudes` y primero en «Requiere atención», con lo que hace falta para
decidir (cartera de la matrícula, menor sin acudiente) y las acciones en la fila: matricular
(la hoja de siempre, con la persona y la entrada puestas) o habilitar (un clic, o con fechas en la
ficha). Hacer lo pedido cierra la solicitud desde donde sea (la de matrícula, con cualquier cohorte
del mismo programa) y al estudiante se le avisa; descartar es explícito, se audita y también se le
avisa.

**Por qué**: el bloqueo por componente (3/10) dependía de que el estudiante «escriba»; sin un
camino en la plataforma, el pedido se perdía en WhatsApp y no había forma de saber qué estaba
pendiente. La cartera se muestra para decidir; habilitar no la mira (`RestrictionPolicy` sigue
siendo quien decide sobre la mora, y la de un menor nunca toca su acceso académico).

**Schema**: tabla nueva `AccessRequest` (migración `20261006000000_access_request`).

**Descartado**: resolver solicitudes a mano («marcar hecha») —se cierran solas al hacerlas—; pedir
cualquier componente futuro, no solo el siguiente.

---

## 2026-12-14 — Trámites con pago: certificado de estudios y grado con código y cuota

**Decisión** (Jhonny, 14/12, a partir de lo que pidió Cristian): el certificado de estudios y los
derechos de grado se piden desde la plataforma, generan una solicitud con número de seguimiento
(`SOL-0001`) y se cobran con su link de pago; el equipo los entrega. Tabla nueva `ServiceRequest`;
el cobro es **una cuota del plan de la matrícula** y no un pago aparte, para que el link de Bold,
el pago registrado a mano, la anulación y los exportes sean los de cartera. Sin pagar a los **15
días** la solicitud se cancela sola y su cuota se anula, así nunca queda como cuota vencida. Menor
o plan de aliado: sin cuota; el equipo registra el pago. Reglas en `acceso-y-cartera.md` §3.

**Descartado**: pagos propios de las solicitudes (obligaba a rehacer `Payment` y `PaymentLink`, que
exigen una cuota); dejar la cuota vencida en mora si no se paga.

---

## 2026-12-14 — «Tutor» en lugar de «asesor», sin mensajes automáticos de espera

**Decisión** (Jhonny, 14/12, a partir de lo que pidió Cristian): a quien atiende el chat se le
llama **tutor** en todo lo que ve el estudiante (botones del bot, avisos, menú «Tutor»). A quien
espera tutor no se le escribe nada automático: se quitan el recordatorio de los 10 minutos y la
propuesta de escribir por correo. Al tomar el chat el tutor saluda con los dos nombres: «Hola,
{nombre} 👋 Soy {tutor}, de ALBA. Estoy para ayudarte a que logres terminar tu bachillerato. ¿En
qué te ayudo?».

**Se mantiene**: los avisos al equipo a los 10 y 30 min (`agent-alerts.service.ts`), el cierre de
los chats sin atender a las 24 h y el id `asesor` de los botones, para que las respuestas a botones
viejos sigan funcionando.

---

## 2026-12-14 — El admin recorre todos los cursos desde Aprender; pagar va primero

**Decisión** (Jhonny, 14/12, a partir de lo que pidió Cristian): quien administra entra a
«Aprender» y ve todos los cursos con contenido para abrirlos en la vista de estudiante; «Ver como
estudiante» de la cohorte y del programa son links a ese listado. Para el estudiante adulto con el
siguiente componente cobrable, pagar en línea es la acción principal y pedírselo al tutor queda como
alternativa; el menor solo lo pide, como ya era (`componentOffer` no le ofrece cobro).

---

## 2026-12-14 — Respuestas rápidas propias: de la institución, con `/atajo`

**Decisión** (Jhonny aprueba la tabla, 14/12; pedido de Cristian): además de las sugeridas del bot,
el equipo guarda sus propias respuestas con un atajo. Son de la institución y no de cada persona,
para que todos respondan lo mismo; cualquiera con `cohort.manage` las crea y edita. «/» en la caja
abre una lista filtrable en vez del menú (6/12), para poder escribir el atajo.

**Descartado**: respuestas personales por tutor (se puede agregar `ownerId` si hace falta).

---

## 2026-12-14 — «Mis documentos» en la ficha de la persona

**Decisión** (Jhonny aprueba la tabla, 14/12; pedido de Cristian): la persona guarda en su cuenta su
documento de identidad, certificados de notas o diploma, y el equipo con `people.manage` sube por
ella. Solo tipos académicos y de identidad: ningún tipo médico (regla 3), y el formulario pide no
subir documentos médicos. Borrar un documento borra el archivo de inmediato.

---

## 2026-12-16 — El acudiente ve los documentos del pupilo, sin subir ni borrar

**Decisión** (Jhonny, 15/12: «que el acudiente vea los documentos del menor»): el acudiente los ve
desde `/familia`, con la misma regla de acceso del resto del área (`progress.read.ward` por
matrícula). No sube ni borra: el área de familia es de solo lectura. Si hace falta que suba, es
cambiar una línea en `lib/http/document-access.ts` y mostrar el formulario.

---

## 2026-12-16 — Seguimiento: una persona, una tarjeta

**Decisión** (Jhonny, 16/12): en `/seguimiento` y en la app, quien tiene varias matrículas activas
sale una sola vez. Está inactiva solo si no estudió en ninguna en 3 días o más; los días cuentan
desde su actividad más reciente. Se le escribe una vez por día y por medio, sin importar desde qué
matrícula.

---

## 2026-12-16 — Sin Storybook

**Decisión** (Jhonny, 16/12): se quita Storybook. No estaba en CI, nadie lo abría y era la única
vulnerabilidad crítica de `pnpm audit`. Las pruebas de interacción que necesitan el componente
colocado en pantalla (menús, desplegables) van en un e2e con Playwright; hoy no hay ninguna.

---

## 2026-12-17 — Registro corto y entrada por último grado aprobado

**Decisión** (Jhonny, 17/12, pedido de Cristian): el registro pide nombre y apellido, fecha de
nacimiento, correo, celular, último grado aprobado y la política (mayores); ya no pide documento
ni contraseña. El grado decide por dónde entra al bachillerato: empieza en el siguiente; desde
6.º o 7.º ve 10 componentes, desde 8.º 8, desde 9.º o 10.º 6 y desde 11.º 4. Un menor ve el
componente gratis; los de pago siguen pidiendo acudiente.

**Por qué la fecha de nacimiento se queda**: sin ella no se sabe si es menor ni si tiene 16 años,
y no se puede matricular ni en la Introducción.

---

## 2026-12-17 — «Tu bachillerato»: los componentes de su ruta, bloqueados, con pagar o tutor

**Decisión** (Jhonny, 17/12; revisa en parte «Sin catálogo», 1/12): quien aún no cursa el
bachillerato ve solo los componentes de su ruta según su último grado aprobado, bloqueados. El
siguiente se puede pagar en línea (un adulto queda matriculado y el componente se abre al pagar) o
pedir a un tutor por WhatsApp; los demás se abren en orden. Un menor solo habla con un tutor: los
programas de pago piden acudiente. Sigue sin haber catálogo de otros programas.

## 2026-12-18 — En la app no se paga

**Decisión (Claude, para validar por Jhonny):** la app no muestra botones de pago (ni «Pagar y
seguir» ni «Pagar para desbloquear»). El estudiante pide la habilitación o habla con un tutor, y el
cobro sigue por el link que manda el tutor (WhatsApp o correo) o desde la web.

**Por qué:** Apple y Google exigen su propio sistema de cobro para contenido digital que se usa en
la app (inferencia, sin revisar con ellos ni con un abogado). Un botón a Bold podría hacer que
rechacen la versión.
