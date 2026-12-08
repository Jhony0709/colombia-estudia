# 15 — Pauta en buscadores (Google Ads y, después, Microsoft Ads)

> **Estado: PROPUESTA (2/12/2026).** Nada de esto está decidido ni hay código. Cada bloque
> marcado **PROPUESTA** espera la decisión de Jhonny. Lo que dice «evidencia» se abrió o se
> midió; lo que dice «inferencia» es razonamiento a confirmar. Lo de Google Ads y Microsoft Ads
> sale de su documentación vigente (enlaces en cada punto), consultada el 2/12/2026.

## Por qué un plan aparte y no una sección de 13

`plan/13-seo.md` tiene su objetivo, sus fases y su criterio de salida a 3 meses (orgánico). La
pauta tiene otro ciclo: dinero diario, cuentas externas, un modelo de datos nuevo (atribución),
un cambio en la política de datos y decisiones que dependen de Kris y de asesoría jurídica.
Mezclarlo alargaría un plan de 247 líneas y le cambiaría el criterio de salida. Este plan
**reutiliza** el mapa de intención y las URLs de 13; no los duplica. Las correcciones que 13
necesita están al final (§9) para que se apliquen allí.

---

## 1. Diagnóstico (sin código)

### 1.1 Lo que el plan 13 da por pendiente y ya existe

| Afirmación en 13                                                     | Realidad (evidencia)                                                                                                                                                                                                         |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| «Analítica: no hay» (`plan/13-seo.md:20`, `:227-228`)                | Vercel Web Analytics está en HEAD: `apps/web/package.json:52`, `lib/observability/web-analytics.tsx:8-24`, montado en `app/layout.tsx:134`. Quita consulta y fragmento antes de enviar (`web-analytics.tsx:10-16`).          |
| Cinco pilares; `/validar-el-bachillerato` en fase 2 (`13-seo.md:81`) | El registro tiene 8 páginas, con `/validar-bachillerato` (sin «el»), `/cuanto-cuesta-el-bachillerato` y `/quienes-somos` (`lib/seo/pages.ts:6-15`). El sitemap de producción lista 12 URL (medido 2/12).                     |
| «Sin precio» (`13-seo.md:28`, `:190`)                                | El precio sale de la plataforma: `app/cuanto-cuesta-el-bachillerato/page.tsx:11-25`. En producción: etapas de $95.000 y $1.300.000 en total con derechos de grado (medido 2/12).                                             |
| «Razón social y NIT» pendientes (`13-seo.md:193`)                    | Los campos existen (`app/quienes-somos/page.tsx:14-16`, `features/admin/server/institution.service.ts:20-21`), pero **en producción no están llenos**: `/quienes-somos` muestra solo marca, correo y WhatsApp (medido 2/12). |

### 1.2 Páginas públicas frente a tráfico pagado

Medición (evidencia, 2/12, **no es Lighthouse**): ni el shell de la nube ni el del equipo llegan a
`:3030` ni a producción (el proxy los rechaza), así que se midió en Chrome de Jhonny con la API de
rendimiento del navegador: escritorio 1440 px, red de Francia, sin limitar CPU ni red, contra
**producción** (no contra `:3030`). Sirve para comparar páginas, no como Core Web Vitals móviles.
Pendiente: Lighthouse móvil (ver §8, tarea manual 1).

| Página                                                                | Intención (mapa de 13)   | `<title>` (≤ 60)                                    | CTA principal                            | FCP / LCP (ms) | Peso  | ¿Sirve como destino de anuncio?                                                                                                                                                        |
| --------------------------------------------------------------------- | ------------------------ | --------------------------------------------------- | ---------------------------------------- | -------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                                   | Marca / virtual nacional | Bachillerato virtual para adultos \| ALBA… (55)     | WhatsApp ×7 enlaces                      | 992 / 1360 IMG | 84 KB | Sí para «virtual» nacional; el hero habla de «tu historia», no repite la búsqueda.                                                                                                     |
| `/bachillerato-para-adultos-bogota`                                   | Local, decidir           | Bachillerato para adultos en Bogotá · ALBA… (57)    | WhatsApp (mensaje propio) + Crear cuenta | 772 / 772 H1   | 77 KB | **Sí**, la mejor coincidencia para el grupo Bogotá.                                                                                                                                    |
| `/cuanto-cuesta-el-bachillerato`                                      | Precio                   | ¿Cuánto cuesta el bachillerato virtual? · ALBA…     | WhatsApp + Crear cuenta                  | 876 / 876 H1   | 74 KB | **Sí**, pero ver riesgos R1 y R2.                                                                                                                                                      |
| `/validar-bachillerato`                                               | «Validar»                | Validar el bachillerato: ICFES o por ciclos · ALBA… | WhatsApp + Crear cuenta                  | 736 / —        | —     | Sí. Honesta con la alternativa ICFES (bueno para calidad, baja la conversión).                                                                                                         |
| `/bachillerato-por-ciclos`                                            | Modalidad                | Bachillerato por ciclos: qué es y cómo funciona     | WhatsApp + Crear cuenta                  | no medida      | —     | Sí para «bachillerato por ciclos / CLEI».                                                                                                                                              |
| `/requisitos`, `/preguntas-frecuentes`, `/contacto`, `/quienes-somos` | Trámite / confianza      | ver `messages/es-CO.json` `sitePages.*`             | WhatsApp + Crear cuenta                  | no medidas     | —     | Como enlaces a sitios (sitelinks), no como destino principal.                                                                                                                          |
| `/registro`                                                           | —                        | Regístrate                                          | Formulario                               | no medible     | —     | **No como destino**: con sesión redirige (`app/(public)/registro/page.tsx:23`); el formulario pide 8 campos con documento y contraseña de 12 (`app/api/auth/register/route.ts:20-35`). |

Los títulos y descripciones salen de `messages/es-CO.json` (`sitePages.<clave>.meta`, p. ej.
`:4157`, `:4464`) por `features/marketing/site-page.tsx:83-89`; todos ≤ 60 caracteres antes de
la marca. Todas las páginas pilar comparten plantilla: respuesta arriba, fuentes, fecha de
revisión, WhatsApp con mensaje propio y «Crear cuenta» (`site-page.tsx:166-310`), y botón
flotante de contacto (`site-page.tsx:351`).

Rendimiento (evidencia + inferencia): CLS 0 en `/`; LCP de los pilares es el `<h1>`, sin
imágenes pesadas. Toda la web es dinámica por el nonce de la CSP (`app/layout.tsx:31-45`); el
HTML sale `no-store` y `x-vercel-cache: MISS` (medido). En mi medición el servidor respondió
rápido, pero desde Colombia en 4G puede no ser igual: por eso hace falta Lighthouse móvil o
PageSpeed Insights antes de gastar.

Coincidencia con el anuncio (message match), lo que falta:

- **Ninguna página repite la palabra exacta de la búsqueda en el CTA.** El CTA dice «Escríbenos
  por WhatsApp» genérico (`messages/es-CO.json`, `sitePages.common`); el mensaje prellenado sí es
  propio de cada página (`:4164`, `:4267`, `:4367`, `:4471`). Inferencia: suficiente para empezar.
- **Portada para «virtual»**: el `<h1>` es «Tu historia también puede continuar» (medido); el
  título sí dice «Bachillerato virtual para adultos» (`messages/es-CO.json:2770`). Si el grupo
  «virtual nacional» rinde, vale la pena el pilar `/bachillerato-virtual-para-adultos` que 13
  deja para fase 4 (`plan/13-seo.md:83`).

### 1.3 Confianza (YMYL) y políticas de Google Ads

Google Ads prohíbe anunciar la **creación de documentos falsos como diplomas** y los servicios de
deshonestidad académica ([Enabling dishonest behavior](https://support.google.com/adspolicy/answer/6016086)).
ALBA no lo es, pero un anuncio de «validar el bachillerato rápido» de una marca sin institución
nombrada se parece a lo que esa política persigue (inferencia). Google puede exigir la
verificación del anunciante, en la que una organización presenta documentos de registro y la
identificación de un representante ([Document requirements](https://support.google.com/adspolicy/answer/9872280)),
y puede seleccionar a un anunciante cuando su contenido parece engañoso
([About verification](https://support.google.com/adspolicy/answer/9703665)).

Estado de «Pendientes que frenan» (`plan/13-seo.md:186-193`):

| Dato                            | Estado hoy (evidencia)                                                                                                                                                                                                              | Bloquea la pauta                                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Precio                          | Publicado en `/cuanto-cuesta-el-bachillerato` y en la FAQ de la portada (`es-CO.json:2743`), **pero** `/preguntas-frecuentes` y el pilar Bogotá dicen «Escríbenos y te contamos el valor» (`:4640`, `:4235`; medido en producción). | Sí: el anuncio de precio llevaría a una web que se contradice (R1).                                                 |
| Institución aliada y resolución | **No se nombra, y es decisión de operación** (Ana Peña, 2/12): hay convenio con varias instituciones y la que gradúa se indica al inscribirse. El copy ya lo dice así (`es-CO.json:4202`, `:4632`, `:4700`).                        | No bloquea. Lo que sí hay que sostener es «registrados ante el Ministerio de Educación» (`:2660`, `:2739`): ver R5. |
| Testimonios con permiso         | No hay: la sección «Historias» no publica ninguna (`features/marketing/sections/stories.tsx:9-12`).                                                                                                                                 | No bloquea; resta confianza.                                                                                        |
| Razón social y NIT              | Campos existen, vacíos en producción (medido).                                                                                                                                                                                      | **Sí**: la verificación del anunciante los pide, y en un tema YMYL es lo primero que se mira.                       |

Riesgos de contenido que la pauta amplifica:

- **R1 — Contradicción de precio** (arriba).
- **R2 — Precio de respaldo**: si la base falla, la web publica los valores fijos
  (`features/messaging/server/facts.service.ts:72-80`, `features/messaging/facts.ts:18-27`:
  $90.000 por etapa) y no los de producción ($95.000). Con pauta, un fallo de base pondría un
  precio falso frente a quien llegó por un anuncio de precio.
- **R3 — «Te puedes graduar en 6 meses»** (`es-CO.json:4470`) sale de `months: 6` fijo
  (`facts.ts:25`) y choca con la regla de 13: «sin duración en meses» (`plan/13-seo.md:218`).
  Con 10 etapas en producción (inferencia: (1.300.000 − 350.000) / 95.000), la cifra necesita que
  Kris la confirme. Ningún anuncio de este plan la usa.
- **R4 — Edad mínima**: 16 años frente a las edades del decreto para la media, pendiente de Kris
  (`plan/13-seo.md:225-226`). Ningún anuncio de este plan la usa.

- **R5 — Validez sin institución nombrada**: la portada afirma «legales y registrados ante el
  Ministerio de Educación» (`es-CO.json:2660`) y «el título queda registrado ante el Ministerio»
  (`:2739`). Como la institución se asigna al inscribirse, quien llega por un anuncio no puede
  comprobarlo antes de escribir. PROPUESTA, a decidir con Ana/Kris: (1) publicar la lista de
  instituciones en convenio con su resolución, sin decir cuál le toca a cada quien (compatible
  con la práctica de Ana), o (2) dejar la frase y responder la duda en el chat. Con (2), ningún
  anuncio menciona validez, título oficial ni Ministerio (los de §4.4 ya no lo hacen).

**PROPUESTA — puerta de entrada de la pauta:** no se activa ninguna campaña hasta que (a) razón
social y NIT de ALBA estén llenos en `/admin/institucion` (son los que pide la verificación del
anunciante; la institución aliada no), (b) R1 corregido, y (c) la política de datos cubra la
medición publicitaria (§2.4). R5 se decide, pero no bloquea si se elige la vía (2).

---

## 2. Medición de conversiones

### 2.1 Qué es una conversión (PROPUESTA)

| Acción                                                  | ¿Conversión en Google Ads?                                              | Por qué                                                                                                                                                         |
| ------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clic en un enlace de WhatsApp                           | **No** (solo dato propio)                                               | Un clic no es un mensaje: abre la app y la persona puede no escribir. Pujar por clics enseña a Google a traer gente que toca y se va.                           |
| Conversación de WhatsApp iniciada con código de campaña | **Sí, primaria al principio**                                           | Es el contacto real y llega por el webhook (`app/api/webhooks/whatsapp/route.ts:22-45`). Volumen suficiente para aprender.                                      |
| Registro completado (`/api/auth/register`)              | Sí, primaria                                                            | Alta en la plataforma; menos volumen.                                                                                                                           |
| Matrícula pagada (Bold, `SALE_APPROVED`)                | Sí, **secundaria con valor** al principio; primaria cuando haya volumen | Es lo que paga la pauta. Llega por `app/api/webhooks/bold/route.ts:1-25`. Poco volumen al inicio: pujar solo por ella deja al algoritmo sin señal (inferencia). |

### 2.2 Las opciones comparadas

|              | a) Etiqueta de Google + Consent Mode v2 + banner                                                                                                                                                                                                           | b) Sin etiqueta: identificadores en el servidor y subida offline                                                                                                                                                                                      | c) Mezcla       |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Coste        | Gratis; un banner propio o un CMP (librería o servicio)                                                                                                                                                                                                    | Gratis; desarrollo propio                                                                                                                                                                                                                             | Suma de ambos   |
| Privacidad   | Cookies publicitarias de Google en el navegador; hoy la política dice que no hay (`es-CO.json:3835`)                                                                                                                                                       | Nada de terceros en el navegador; el identificador de clic se guarda propio y solo se envía a Google al convertir                                                                                                                                     | Igual que (a)   |
| CSP          | Abre `connect-src` e `img-src` a dominios de Google (lista exacta a tomar de la guía de CSP de Google, dominio por dominio, si se elige)                                                                                                                   | **Sin cambios**: todo va a `'self'` (`middleware.ts:44`)                                                                                                                                                                                              | Igual que (a)   |
| Esfuerzo     | Bajo en código, medio en consentimiento                                                                                                                                                                                                                    | Medio: modelo de datos, endpoint, enlace del código en WhatsApp y trabajo programado                                                                                                                                                                  | Alto            |
| WhatsApp     | **No lo resuelve**: el mensaje ocurre fuera de la web                                                                                                                                                                                                      | Lo resuelve con el código en el mensaje prellenado (§2.3)                                                                                                                                                                                             | Lo resuelve (b) |
| Consent Mode | Aplica: Google exige consentimiento según su política de la UE para usuarios del EEE, Reino Unido y Suiza ([Google](https://support.google.com/admanager/answer/10076805)); Colombia no está, pero nuestra política sí promete pedirlo (`es-CO.json:3859`) | La Data Manager API lleva un objeto de consentimiento (`ad_user_data`, `ad_personalization`) por evento o por petición ([mapeo de campos](https://developers.google.com/data-manager/api/devguides/events/google-ads/offline/upgrade/field-mappings)) | —               |

**PROPUESTA: opción (b).** Es la única que mide WhatsApp, no toca la CSP y no mete terceros en el
navegador. La (a) no aporta nada que (b) no cubra para una web cuyo contacto principal es
WhatsApp.

Hechos de la documentación que condicionan (b):

- Se sube con el **identificador del clic**: exactamente uno de GCLID, GBRAID o WBRAID por
  conversión ([ejemplo oficial](https://developers.google.com/google-ads/api/samples/upload-offline-conversion)),
  con la etiqueta automática activada en la cuenta ([GCLID](https://support.google.com/google-ads/answer/7012522)).
- **La API de subida cambió**: desde el 15/6/2026 las subidas de conversiones offline se migran a
  la **Data Manager API** y quedan bloqueadas en la Google Ads API
  ([Google Ads Help](https://support.google.com/google-ads/answer/13321563)). Se envía con
  `events.ingest` a una acción de conversión de tipo `UPLOAD_CLICKS`
  ([Send events](https://developers.google.com/data-manager/api/devguides/events/send-events)).
  Pide credenciales con un alcance distinto al de la Google Ads API (mismo mapeo de campos).
- **Plazos**: Google guarda el GCLID 90 días; lo que se suba después no entra
  ([errores de importación](https://support.google.com/google-ads/answer/13321563)). Tras crear la
  acción de conversión hay que esperar 4 a 6 horas antes de subir
  ([GCLID](https://support.google.com/google-ads/answer/7012522)). Una conversión no puede ser
  anterior al clic ([FAQ](https://support.google.com/google-ads/answer/10029210)).
- **Deduplicación**: Google usa `transactionId` para no contar dos veces la misma conversión
  dentro de una acción ([Send events](https://developers.google.com/data-manager/api/devguides/events/google-ads/offline/send-events)).
  Usaríamos el id interno (conversación, persona o pago).
- **Microsoft Ads**: misma idea con MSCLKID; hasta 1.000 conversiones por petición y dos horas de
  espera tras crear el objetivo ([ApplyOfflineConversions](https://learn.microsoft.com/en-us/advertising/campaign-management-service/applyofflineconversions?view=bingads-13)).
  El MSCLKID es opcional si se envía correo o teléfono con hash
  ([OfflineConversion](https://learn.microsoft.com/en-ca/advertising/campaign-management-service/offlineconversion?view=bingads-13)).

### 2.3 Cómo se atribuye un contacto de WhatsApp (PROPUESTA)

1. Llega un clic con `gclid`/`gbraid`/`wbraid`/`msclkid` y UTM. Hoy la canónica ya lo absorbe
   (`lib/seo/page-metadata.ts:21`: canónica sin consulta) y la analítica lo borra antes de enviar
   (`web-analytics.tsx:12`): no hay que tocar nada de eso.
2. Un componente cliente de las páginas públicas lee esos parámetros **una vez** y los manda por
   `POST /api/attribution` (mismo origen). El servidor guarda `AdClick { code, gclid | gbraid |
wbraid | msclkid, utm_*, landingPath, createdAt }` y devuelve un **código corto aleatorio**
   (p. ej. `K7Q2`), que el navegador guarda en `sessionStorage` (no es cookie). Después limpia la
   URL con `history.replaceState`.
3. Los enlaces de WhatsApp de esa visita llevan el código al final del mensaje prellenado:
   `…terminar mi bachillerato. (Ref. K7Q2)`. **El código no es un dato personal** y es lo único que
   viaja en la URL de `wa.me`; el GCLID nunca sale de nuestro servidor salvo hacia Google.
   `Referrer-Policy: strict-origin-when-cross-origin` (`middleware.ts:63`) ya evita filtrar la ruta.
4. El webhook de WhatsApp (`features/messaging/server/inbound.service.ts`) busca `Ref. XXXX` en el
   primer mensaje de la conversación y enlaza `Conversation` con el `AdClick`.
5. `/registro` lee el código de `sessionStorage` y lo manda con el formulario; Bold hereda la
   atribución de la persona.
6. Un trabajo programado (`/api/jobs/…`, autenticado con `CRON_SECRET` como los demás:
   `lib/authz/routes.ts:30`) sube cada hora las conversiones nuevas a la Data Manager API.

Límites honestos (inferencia): quien borra el código del mensaje o escribe desde otro teléfono no
se atribuye; quien hace clic en el **recurso de mensaje** de Google (WhatsApp directo desde el
anuncio) no pasa por la web y se mide en el informe de ese recurso
([message assets](https://support.google.com/google-ads/answer/14888522)).

### 2.4 Datos personales y conversiones mejoradas

- La política vigente dice que no hay cookies publicitarias ni de analítica de terceros
  (`es-CO.json:3835`), promete pedir consentimiento antes de activarlas (`:3859`) y no lista a
  Google entre los encargados (`:3788`) ni la medición de publicidad entre las finalidades
  (`:3747-3762`). Si cambian las finalidades, la propia política promete pedir una nueva
  autorización (`:3863`).
- **Inferencia, a confirmar con asesoría jurídica**: aun sin cookies, enlazar un GCLID con una
  persona y enviarlo a Google es tratamiento con una finalidad nueva y un destinatario nuevo. Hay
  que añadir la finalidad «medir qué anuncios nos traen estudiantes», nombrar a Google (y a
  Microsoft si se usa) y explicar la transferencia.
- **Conversiones mejoradas para leads (correo o teléfono con hash): NO por ahora.** La política
  no lo cubre. Google las recomienda frente al GCLID solo
  ([upgrade offline imports](https://support.google.com/google-ads/answer/15479791)), pero sin
  autorización expresa no se envían.
- Nada de datos personales en URLs: el único parámetro propio es el código aleatorio.

---

## 3. Páginas de destino (PROPUESTA)

- **Reutilizar los pilares; ninguna página nueva para la pauta en esta fase.** Ya existe una
  página por intención (`lib/seo/pages.ts:6-15`) y cada una tiene su mensaje de WhatsApp. Una
  variante de pauta casi igual sería contenido duplicado y otra cosa que mantener al día.
- Si más adelante una variante hace falta (prueba A/B de cabecera), irá con `noindex` y canónica
  al pilar, fuera del sitemap y de `SITE_PAGES`. Hoy no se propone ninguna.
- Grupo → página: Bogotá → `/bachillerato-para-adultos-bogota`; precio →
  `/cuanto-cuesta-el-bachillerato`; validar → `/validar-bachillerato`; ciclos →
  `/bachillerato-por-ciclos`; virtual nacional → `/` (hasta que exista el pilar nacional).
- **WhatsApp por delante del formulario.** El bot atiende 24/7 (`features/messaging/facts.ts:32-37`)
  y el registro es largo (8 campos, documento, contraseña de 12). Un formulario corto (nombre +
  WhatsApp) sería otro tratamiento de datos y otro endpoint; no se propone hasta ver si WhatsApp
  se queda corto.

---

## 4. Plan de campañas (para que Jhonny lo monte; PROPUESTA)

Los volúmenes **no están medidos** (`plan/13-seo.md:42-43`): antes de montar nada, sacar volumen y
CPC estimado de Keyword Planner con ubicación Bogotá para cada grupo y ajustar esta tabla.

### 4.1 Estructura

Una campaña de búsqueda **«Bogotá – Bachillerato adultos»**, ubicación Bogotá, idioma español,
solo red de búsqueda (sin red de display ni socios al principio). Orientación por **presencia**
en la ubicación, no por interés (verificar la opción en Configuración › Ubicaciones).

| Grupo de anuncios | Palabras clave (concordancia)                                                                                                           | Página                              | Anuncio                            |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------- |
| Adultos Bogotá    | [bachillerato para adultos bogota] · [terminar el bachillerato en bogota] · "colegio para adultos bogota" · "bachillerato para adultos" | `/bachillerato-para-adultos-bogota` | A1                                 |
| Precio            | "cuanto cuesta el bachillerato" · "precio bachillerato para adultos" · "bachillerato virtual precio"                                    | `/cuanto-cuesta-el-bachillerato`    | A2                                 |
| Validar           | "validar el bachillerato" · "validar bachillerato bogota" · [como validar el bachillerato]                                              | `/validar-bachillerato`             | A3                                 |
| Ciclos            | "bachillerato por ciclos" · "bachillerato acelerado" · "clei adultos"                                                                   | `/bachillerato-por-ciclos`          | A1 (sin el titular «Desde Bogotá») |
| Marca             | [alba futuro educativo] · "alba bachillerato"                                                                                           | `/`                                 | A1                                 |

`[…]` = exacta; `"…"` = de frase. Sin concordancia amplia hasta tener conversiones que la guíen
(inferencia). **Virtual nacional** queda como segunda campaña cuando la de Bogotá tenga datos,
igual que en 13 (`plan/13-seo.md:171-174`).

### 4.2 Negativas (lista de cuenta)

`gratis` · `gratuito` · `sin costo` · `sed` · `secretaria de educacion` · `colegio publico` ·
`colegio distrital` · `matriculaton` · `empleo` · `vacantes` · `trabajo docente` · `profesor` ·
`docentes` · `pdf` · `descargar` · `respuestas` · `simulacro` · `pre icfes` · `resultados icfes` ·
`comprar diploma` · `diploma falso` · `titulo falso` · `universidad` · `sena` · `tecnico` ·
`ingles` · `niños`.

Ojo: no poner `trabajo` sola (bloquearía «estudiar y trabajar», que es público objetivo). La
búsqueda «validar bachillerato gratis» no se compra; se gana en orgánico con la sección honesta
de `/validar-bachillerato` (decisión 4 de 13, `plan/13-seo.md:36-38`).

### 4.3 Recursos (antes «extensiones»)

- **Mensaje (WhatsApp)**: abre WhatsApp desde el anuncio, en Búsqueda y Performance Max; pide un
  número de WhatsApp Business y un mensaje inicial, y **el titular no debe mencionar WhatsApp**
  ([message assets](https://support.google.com/google-ads/answer/14888522)). Está en beta y pide
  buen historial de políticas: puede no estar disponible al inicio. Mensaje inicial propuesto:
  «Hola, vengo de Google y quiero terminar mi bachillerato.» (no lleva código: no pasa por la web).
- **Enlaces a sitios**: Precio · Requisitos · Por ciclos · Preguntas frecuentes · Quiénes somos.
- **Llamada**: solo si alguien contesta. Programarla en el horario de asesores, que hoy es
  propuesta sin confirmar (`features/messaging/facts.ts:32-37`: lunes a sábado, 8 a 18).
- Textos destacados: «Matrícula gratis», «100 % en línea», «A tu ritmo», «Con tutor».

### 4.4 Anuncios adaptables

Límites: titulares de 30 caracteres, descripciones de 90, entre 3 y 15 titulares y entre 2 y 4
descripciones ([About responsive search ads](https://support.google.com/google-ads/answer/7684791)).
Longitudes contadas con un script. Ningún texto usa duración en meses, edad mínima, «oficial» ni
«válido» (pendientes R3, R4 y R5).

**A1 — Adultos Bogotá**

| Tipo | Texto                                                                                     | Car. |
| ---- | ----------------------------------------------------------------------------------------- | ---- |
| T    | Bachillerato para adultos                                                                 | 25   |
| T    | Termina tu bachillerato                                                                   | 23   |
| T    | Estudia 100 % en línea                                                                    | 22   |
| T    | Desde Bogotá, a tu ritmo                                                                  | 24   |
| T    | Empieza donde lo dejaste                                                                  | 24   |
| T    | Bachillerato por ciclos                                                                   | 23   |
| T    | Con tutor que te acompaña                                                                 | 25   |
| T    | Matrícula gratis                                                                          | 16   |
| T    | Estudia desde el celular                                                                  | 24   |
| T    | No repites lo que aprobaste                                                               | 27   |
| T    | Requisitos claros y cortos                                                                | 26   |
| T    | Escríbenos y te orientamos                                                                | 26   |
| D    | Termina el bachillerato por ciclos, 100 % en línea y a tu ritmo, con un tutor contigo.    | 86   |
| D    | Empiezas en el ciclo que te corresponde según el último grado que aprobaste. Pregúntanos. | 89   |
| D    | Sin horarios fijos: estudias cuando te deja el trabajo, desde el celular o el computador. | 89   |
| D    | Matrícula gratis y pagas por etapas. Mira el precio completo publicado en nuestra web.    | 86   |

**A2 — Precio** (solo cuando R1 esté corregido)

| Tipo | Texto                                                                                     | Car. |
| ---- | ----------------------------------------------------------------------------------------- | ---- |
| T    | ¿Cuánto cuesta terminarlo?                                                                | 26   |
| T    | Precio publicado en la web                                                                | 26   |
| T    | Matrícula gratis                                                                          | 16   |
| T    | Pagas por etapas                                                                          | 16   |
| T    | Tarjeta, PSE o Nequi                                                                      | 20   |
| T    | Bachillerato para adultos                                                                 | 25   |
| T    | Bachillerato 100 % virtual                                                                | 26   |
| T    | Plan de pagos con un asesor                                                               | 27   |
| T    | Mira el valor completo                                                                    | 22   |
| T    | Derechos de grado incluidos                                                               | 27   |
| D    | Matrícula gratis y pagas por etapas. El valor completo, con derechos de grado, en la web. | 89   |
| D    | Paga cada etapa con tarjeta, PSE o Nequi, o acuerda un plan de pagos con un asesor.       | 83   |
| D    | Bachillerato por ciclos 100 % en línea: estudias a tu ritmo y con acompañamiento.         | 81   |

«Derechos de grado incluidos» es verdad para el **total** publicado (`cuanto-cuesta…/page.tsx:20`),
no para el precio por etapa: si Google lo pone junto a un titular de etapa, puede leerse mal.
Quitarlo si se prefiere no arriesgar. Sin montos en el anuncio: el precio cambia en la plataforma
y el anuncio no.

**A3 — Validar**

| Tipo | Texto                                                                                 | Car. |
| ---- | ------------------------------------------------------------------------------------- | ---- |
| T    | Validar el bachillerato                                                               | 23   |
| T    | ICFES o por ciclos: compara                                                           | 27   |
| T    | Te explicamos las 2 opciones                                                          | 28   |
| T    | Sin repetir lo que aprobaste                                                          | 28   |
| T    | Estudia con acompañamiento                                                            | 26   |
| T    | Bachillerato por ciclos                                                               | 23   |
| T    | 100 % en línea                                                                        | 14   |
| T    | Mira cuál te conviene                                                                 | 21   |
| T    | Requisitos para validar                                                               | 23   |
| T    | Empieza donde lo dejaste                                                              | 24   |
| D    | Examen del ICFES o bachillerato por ciclos: diferencias, requisitos y cuál te sirve.  | 84   |
| D    | Por ciclos estudias en línea, a tu ritmo y con tutor, desde tu último grado aprobado. | 85   |
| D    | ¿Prefieres el examen del ICFES? También te lo explicamos. Escríbenos y te orientamos. | 85   |

### 4.5 Presupuesto de prueba y criterio (inferencia: calibrar con Keyword Planner)

- **4 semanas a 50.000 COP/día** (~1,5 M COP) en la campaña de Bogotá. Puja: CPC manual o
  «Maximizar clics» con tope de CPC hasta tener ~15 conversiones primarias; luego «Maximizar
  conversiones». Umbral de práctica, no de documentación de Google.
- Revisión semanal de términos de búsqueda: cada término irrelevante pasa a negativa.
- **Subir** (+30 %) si el coste por conversación con código está por debajo de lo que vale un
  estudiante a la empresa dividido por la tasa conversación → matrícula pagada. Con $1.300.000
  de valor total (medido), Jhonny fija el tope de CAC; el plan no lo inventa.
- **Cortar** un grupo si tras ~2× el CPA objetivo gastado no trae conversiones; **pausar todo** si
  en 2 semanas no hay ninguna conversación con código (señal de que la medición falla, no la pauta).

---

## 5. Search Console y Google Business Profile

- **Search Console**: hay propiedad con datos (`plan/13-seo.md:13`). PROPUESTA: si no es ya de
  dominio, añadir la **propiedad de dominio** con un registro TXT en el DNS, que cubre `www`,
  `http` y subdominios en una sola propiedad ([Google](https://support.google.com/a/answer/183895)).
  Reenviar `sitemap.xml` (hoy 12 URL, medido) y pedir indexación de los 8 pilares, que es la 0.6
  pendiente (`plan/13-seo.md:229`).
- **Google Business Profile — cambia el plan 13.** La fase 3.1 (`plan/13-seo.md:163-165`) lo
  da por hecho, pero para tener perfil un negocio **debe atender en persona** en su horario
  ([eligibility](https://support.google.com/business/answer/13763036)), y un negocio solo en línea
  no es elegible. ALBA es 100 % virtual y sin sede de atención (`plan/13-seo.md:217-219`). Una
  empresa de área de servicio va a donde el cliente y oculta su dirección
  ([service areas](https://support.google.com/business/answer/9157481)), cosa que ALBA tampoco
  hace. **PROPUESTA: no crear el perfil** salvo que Kris confirme atención presencial real; los
  recursos de ubicación de Google Ads dependen de él, así que tampoco se usan.

---

## 6. Fases de código (después de decidir; cada una cierra con auditoría)

Doc antes que código (`CLAUDE.md:84-87`): cada fase empieza en `reference/`.

| Fase | Qué                                                                                                                                                                                                                                                                                                                     | Toca archivos protegidos                                                                   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| P0   | Copy: R1 (FAQ y Bogotá con el precio de la plataforma), R5 según la vía elegida, retirar R3 si Kris no lo confirma. Política de datos nueva versión (texto de asesoría). Sin lógica.                                                                                                                                    | No                                                                                         |
| P1   | Captura: `AdClick` + `Conversation.adClickId` + `Person.adClickId` (o tabla puente); `POST /api/attribution` público con límite de frecuencia; componente cliente; código en el mensaje de `wa.me`; lectura en el webhook y en el registro. `reference/05-database`, `02-api/endpoints.md`, `06-external-integrations`. | **Sí**: `prisma/schema.prisma`; `lib/authz/routes.ts` (no protegido) para la ruta pública. |
| P2   | Subida: trabajo programado a la Data Manager API con `fetch` y firma JWT con Web Crypto (sin librerías nuevas); variables de entorno que configura Jhonny; registro de lo subido para no repetir.                                                                                                                       | Posible `vercel.json`/cron; sin `.env*`.                                                   |
| P3   | Microsoft Ads (MSCLKID) con el mismo modelo, si se decide.                                                                                                                                                                                                                                                              | No                                                                                         |

La opción (b) **no toca `middleware.ts`** ni la CSP.

---

## 7. Decisiones que pide este plan

1. ¿Opción (b) para medir? (§2.2)
2. ¿Las tres conversiones y su papel (primaria/secundaria)? (§2.1)
3. ¿Puerta de entrada de §1.3 (NIT, R1, política) antes de gastar? ¿Y qué vía para R5?
4. ¿Sin conversiones mejoradas hasta que la política lo cubra? (§2.4)
5. ¿Pilares como destino, sin variantes de pauta? (§3)
6. ¿Presupuesto y criterio de §4.5, o otros números tras Keyword Planner?
7. ¿Quitar Google Business Profile de la fase 3 de 13? (§5)

## 8. Tareas manuales de Jhonny (yo no toco cuentas)

1. **Lighthouse móvil** desde tu máquina (no se pudo desde aquí):
   `npx lighthouse https://albafuturoeducativo.com/bachillerato-para-adultos-bogota --form-factor=mobile --only-categories=performance --view`
   (repetir con `/`, `/cuanto-cuesta-el-bachillerato`, `/validar-bachillerato`), o PageSpeed
   Insights, que además trae datos de campo si hay tráfico. `npx` no añade dependencias al repo.
2. Keyword Planner (Bogotá) para los grupos de §4.1.
3. Llenar razón social y NIT en `/admin/institucion`.
4. Search Console: propiedad de dominio por DNS, reenviar el sitemap, pedir indexación (§5).
5. Google Ads: activar la etiqueta automática; crear las acciones de conversión de tipo
   importación desde clics; credenciales de la Data Manager API en variables de entorno (nunca en
   el chat ni en el repo).
6. Asesoría jurídica sobre la nueva finalidad y la transferencia a Google (§2.4).

## 9. Correcciones a `plan/13-seo.md` (para aplicar allí)

- `:20`, `:227-228`: la analítica ya está (Vercel Web Analytics, ver §1.1).
- `:81`, `:149`: la URL real es `/validar-bachillerato` y ya existe.
- `:28`, `:190`, `:218`: el precio ya se publica; la regla «sin duración en meses» choca con
  `es-CO.json:4470` (R3).
- `:163-165`: Perfil de Empresa, ver §5.
