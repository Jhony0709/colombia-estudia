# 03 — App móvil

Decisión: `PRODUCT_DECISIONS.md`, «App móvil con Expo y `@fluxus-ui/native`» (27/11). La app es un
cliente más de la API: no decide acceso, progreso ni cartera. Lo que no está aquí no existe en
la app; se escribe aquí antes que en `apps/mobile`.

## Paquetes

| Paquete                                  | Qué es                                                                                                                                                                              | Regla                                                                   |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `apps/mobile`                            | La app, con Expo 58 (`expo ~58.1.0`). React, React Native, Reanimated y worklets van en las versiones que fija `expo/bundledNativeModules.json`, no en las últimas de npm           | Nueva dependencia, con aprobación (`CLAUDE.md`)                         |
| `@fluxus-ui/native` y `@fluxus-ui/icons` | De npm desde el 28/11, versión exacta (`0.4.0`). Las entradas `icon` (`react-native-svg`) y `haptics` (`expo-haptics`) tienen sus librerías en la app; la principal no las necesita | No se parchea: lo que falte se pide en Fluxus, que publica otra versión |

En el monorepo conviven React 18.3 (web) y el de Expo (app): `apps/mobile/metro.config.js` hace
que React, React Native, Reanimated, worklets, `react-native-svg` y `expo-haptics` se resuelvan
siempre desde la app. Fluxus llega como módulos ES: Jest lo transforma (`apps/mobile/jest.config.js`).
La háptica se activa una vez en la raíz (`enableHaptics`, `app/_layout.tsx`). `expo-blur` (30/11) da el velo del desenfoque de la marca.

Los tipos, igual: el `package.json` raíz fija `@types/react` 18 (el de la web) para que pnpm no
hoistee el 19 y lo tomen los `.d.ts` de `next` y compañía; la app usa el 19 con
`apps/mobile/tsconfig.check.json`, que lo fuerza para todo su programa.

**Navegación:** `expo-router` (rutas en `apps/mobile/app/`). Sin sesión, `app/_layout.tsx` pinta
la pantalla de acceso; con ella, `app/index.tsx` lleva a cada rol a su inicio (`src/roles.ts`).
**Pestañas (28/11):** las del sistema (`expo-router/native-tabs`; iconos SF Symbols en iOS y
Material Symbols con `expo-symbols` en Android). Equipo (`app/(equipo)/_layout.tsx`): Mensajes,
Solicitudes y Cuenta (quién entró, los avisos, la web y salir). Estudiante
(`app/aprender/_layout.tsx`): Mi ruta, Pagos y Perfil (1/12: Calendario queda oculta por ahora,
con `hidden`, y `/aprender/calendario` se abre en el navegador; 30/11: Mi ruta, Calendario, Pagos
y Perfil; antes Mi ruta, Avisos, Calendario y Mi cuenta). Cada pestaña es la raíz de
su pila: sin «Volver»; lo que se abre desde ella sí lo lleva. Una persona que entra en las
pestañas del otro rol vuelve a su inicio. **El chat** (`app/(chat)/mensajes/[id].tsx`, 28/11) se
abre encima de las pestañas, como en WhatsApp: sin la barra de abajo. La dirección es la misma,
`/mensajes/[id]`.

## Sesión

**Por token desde M0** (Jhonny, 27/11). La app no usa cookies (`credentials: 'omit'`):

- entrar: `POST /api/auth/token` con correo y contraseña → `{ accessToken, refreshToken, expiresAt }`;
- cada pedido: `Authorization: Bearer <accessToken>`, que el servidor valida con Supabase en
  `getSupabaseUser` (`apps/web/lib/auth/supabase-server.ts`); con `Bearer` no mira la cookie, y
  un token que no sirve es anónimo (401);
- renovar: `POST /api/auth/refresh` con el `refreshToken`, un minuto antes de que caduque o ante
  un 401; varios pedidos esperan la misma renovación y se reintentan una vez;
- salir: `POST /api/auth/logout` con `Bearer` revoca esa sesión en Supabase; la app borra sus
  tokens aunque el servidor no responda.

Solo el `refreshToken` queda en el teléfono, en `expo-secure-store` (Keychain en iOS, Keystore
en Android); el `accessToken` vive en memoria, así que al abrir la app lo primero es renovar.
Si la renovación responde 400 o 401, la app olvida la sesión y vuelve a «Sin sesión»; sin red,
la conserva. Una cuenta del equipo con segundo factor obligatorio recibe primero
tokens `aal1` y el `factorId`; con el código, `POST /api/auth/token/mfa` los cambia por un par
`aal2`. Con `aal1` las rutas del equipo responden 403 (`apps/web/lib/authz/request-context.ts`,
`mfaPending`). Si nunca activó el factor, 403: se activa en la web. La sesión dura lo que diga la configuración de sesiones del proyecto de
Supabase; la app no pone otro tope.

**Lo que solo se comprueba en un teléfono:** la sesión sobrevive a cerrar la app; se renueva
sola; «Salir» la borra y ya no sirve en el servidor.

## Pantallas

### M0 — Acceso

Una pantalla, con `Text`, `TextField`, `Button` y `Message` de `@fluxus-ui/native`.

| Estado                           | Qué se ve                                                                                                                     | De dónde sale                                                        |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Comprobando                      | Nada que leer todavía; el lector oye «Cargando»                                                                               | `GET /api/me` al abrir                                               |
| Sin conexión al abrir            | «Sin conexión»: la sesión guardada se conserva. «Reintentar», y sola al volver la app al frente                               | `GET /api/me` sin respuesta, o con otro error que no sea 401         |
| Sin sesión                       | Correo, contraseña (con «Mostrar»), «Entrar» y «¿Olvidaste tu contraseña?» (abre `/auth/recuperar` de la web en el navegador) | Sin tokens guardados, o `GET /api/me` → 401                          |
| Campo vacío o correo sin `@`     | Error bajo el campo, sin llamar al servidor                                                                                   | En la app                                                            |
| Enviando                         | «Entrar» ocupado; no admite otra pulsación                                                                                    | —                                                                    |
| Correo o contraseña incorrectos  | Aviso de error con el mensaje del servidor                                                                                    | 401 `UNAUTHENTICATED` de `POST /api/auth/token`                      |
| Correo que el servidor no acepta | «Revisa el correo y la contraseña»                                                                                            | 400 `VALIDATION_ERROR` (Zod)                                         |
| Demasiados intentos              | «Espera unos minutos y vuelve a intentarlo»                                                                                   | 429 `RATE_LIMITED` (10 en 10 min, el mismo cupo que el login web)    |
| Sin conexión o servidor caído    | «No pudimos conectar. Revisa tu conexión»                                                                                     | Error de red o 5xx                                                   |
| Código del segundo factor        | «Código de verificación» (6 dígitos, el de la app de autenticación) y «Verificar»                                             | `POST /api/auth/token` → `{ mfa }`; luego `POST /api/auth/token/mfa` |
| Código incorrecto                | Error bajo el campo                                                                                                           | 400 de `POST /api/auth/token/mfa`                                    |
| Segundo factor sin activar       | «Activa el segundo factor en la web», con enlace                                                                              | 403 de `POST /api/auth/token`                                        |
| Otro rol                         | «La app es para el equipo y los estudiantes. Usa la web», con enlace; la sesión se cierra                                     | `GET /api/me` sin `ADMIN`, `OPERATIONS`, `INSTRUCTOR` ni `STUDENT`   |
| Sesión iniciada                  | ADMIN u OPERATIONS → «Mensajes» (M1); INSTRUCTOR → «Entregas» (29/11); STUDENT → «Mi ruta» (M2)                               | `GET /api/me`                                                        |

### M1 — Equipo: Mensajes

Para ADMIN y OPERATIONS (Jhonny, 27/11), lo mismo que `/mensajes` en la web, sin lo que pide
pantalla grande.

| Pantalla                   | Qué hace                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Endpoint                                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Bandeja                    | Pestañas «En espera», «Míos» y «Abiertos»; cada fila con el nombre, el último mensaje y cuánto hace                                                                                                                                                                                                                                                                                                                                                                                            | `GET /api/conversations?view=waiting\|mine\|open`                                                                       |
| Chat                       | Los mensajes, con audio, foto, video y documento. Abajo, siempre a la vista y sobre el teclado, una franja: «+» (cerrar el chat, con confirmación, y «Más opciones en la web»), el campo, que crece hasta seis líneas, y enviar, apagado si está vacío. Lo enviado sale al instante («Enviando…»); si falla, «No se envió» y «Reintentar». El borrador de cada chat se guarda mientras la app está abierta. Sin tomarlo, la franja es «Tomar chat»; si lo atiende otra persona, «Solo lectura» | `GET /api/conversations/[id]`, `POST …/take`, `POST …/messages`, `POST …/close`                                         |
| Respuestas rápidas (15/12) | `GET /api/saved-replies` (`app/api/saved-replies/route.ts`): «/» al empezar en la caja abre una lista sobre la franja con las del equipo (`/atajo`) y las sugeridas del bot, y lo que sigue la filtra; pulsar una la pone en la caja. Crearlas y editarlas, en la web (`/mensajes/respuestas`)                                                                                                                                                                                                 |
| Nota de voz (18/12)        | `POST /api/conversations/[id]/messages/audio` (los bytes, `audio/mp4`; el `fetch` de Expo no sube `{ uri }` en un `FormData`, `src/files.ts`): con la caja vacía el micrófono ocupa el lugar de enviar; graba AAC mono en `.m4a` (`expo-audio`, hasta 3 minutos) con descartar y enviar, y sale como los mensajes: al instante y con reintento. Permiso del micrófono en `app.json` (`expo-audio` e `expo-image-picker`, que antes lo bloqueaba): necesita una build nueva                     |
| Archivo del chat           | La URL firmada para el reproductor o el visor                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `GET …/messages/[messageId]/media?as=url`                                                                               |
| Al día                     | Con la app en primer plano, cada 5 s; si cambió, vuelve a pedir la bandeja o el chat. Con un chat abierto marca que quien lo atiende lo ve                                                                                                                                                                                                                                                                                                                                                     | `GET /api/conversations/pulse?id=`                                                                                      |
| Solicitudes                | Lo que piden los estudiantes (como `/solicitudes`): «Abiertas» y «Cerradas»; quién, qué, desde cuándo y lo que hace falta para decidir. «Habilitar», «Dar otra oportunidad» y «Descartar», con confirmación                                                                                                                                                                                                                                                                                    | `GET /api/access-requests?status=`, `PATCH /api/access-requests/[id]`, `PUT /api/cohorts/enrollments/[id]/modules/[id]` |
| Seguimiento (15/12)        | Pestaña para ADMIN y OPERATIONS, como `/seguimiento` de la web: `GET /api/follow-up` y `POST /api/follow-up/[enrollmentId]`. Una tarjeta por persona con sus programas (16/12), por tramo (3–6, 7–13, 14+ días) con «Correo» y «WhatsApp»; sin correo o sin plantilla, el botón no se puede pulsar y dice por qué; un `CONFLICT` dice el motivo del servidor. Tirar actualiza                                                                                                                  |

**La ficha y lo demás del chat (19/12):** «Ficha» arriba del chat abre lo que la web tiene al lado
(`GET /api/conversations/[id]/file`): la persona (ruta, matrícula, cartera y su ficha en la web) o,
sin enlazar, «Enlazar por correo»; «Quiere seguir con su bachillerato», que comprueba
(`…/enrollments/preview`) y matricula desde su componente (`POST …/enrollments`, sin dejar otros
abiertos: eso, en la web); y lo que contó al bot, con «Crear persona». En «+»: «Plantillas» (abajo) y los trámites (link del certificado o del grado, pedir el
certificado o el grado). Fuera de las 24 h, «Enviar plantilla para retomar». Siguen en la web: el formato del texto y, de las solicitudes, matricular con la hoja
completa, habilitar con fechas y la cartera.

**Plantillas (19/12):** «+» abre con «Plantillas»; la hoja cambia de página con «‹ Volver»
(`src/messages/Templates.tsx`). La lista busca por nombre, atajo, texto o botones, con «Del equipo» y
«Del bot»; tocar una la usa (el texto va a la caja y sus botones quedan en una franja encima, con
«Editar» y «×»; con ellos no hay nota de voz y la franja lo dice), y «Editar» abre el editor. Si ya
había algo escrito, pregunta «Reemplazar lo escrito» o «Añadir al final». El editor (nombre, atajo
que sale del nombre, mensaje, hasta 3 botones con contador y «Así le llega por WhatsApp») guarda y
usa, usa sin guardar o borra con confirmación; «Guardar lo escrito como plantilla» arriba de la
lista. Fuera de las 24 h o sin tomar el chat, se crean y editan pero no se usan. «/» deja también
los botones. Las del bot van sin botones: los suyos («Hablar con un asesor») no tienen sentido
cuando ya atiende una persona. Reemplaza «Mensaje con botones» (fx129).

**Revisión de escenarios (19/12):** tocar el nombre arriba también abre la ficha (como en WhatsApp).
Las hojas de la app (`src/ui/Sheet.tsx`) dejan lo de abajo sobre la raya de inicio y sobre el
teclado, que en su ventana no empuja nada, y su asa se llama «Cerrar». Si la matrícula y la cartera
no cargan, la ficha lo dice (no «No tiene matrícula»); de la comprobación de matrícula se vuelve sin
matricular. Dos botones de respuesta con el mismo título no se envían (WhatsApp no los acepta).
Enviada la plantilla para retomar, en su lugar queda «Plantilla enviada…» hasta que responda, también
si salió desde la web (`followedUp`).

**Citar y cobrar (18/12, Kris):** mantener pulsado un mensaje (o la acción «Responder» del lector)
lo cita: una franja encima de la caja dice a quién se responde, con «×» para quitarlo, y el texto o
la nota de voz salen con `replyToId`; lo citado se ve encima del mensaje que lo cita. Con
`billing.manage` (ADMIN y OPERATIONS), «+» tiene «Link de pago» de la próxima cuota o, sin
ninguna, «Cobro rápido» por los componentes siguientes (`charge` y `quick` de
`GET /api/conversations/[id]`, `POST …/payment-link`): «Dejar en el chat» o «Enviar al correo»,
cada uno con el motivo si no se puede; el resultado, en un aviso (`ChargeSheet.tsx`). **Fuera de M1:** notificaciones push y que el «Abrir chat» del
aviso por WhatsApp abra la app (M4).

### M1b — Equipo: Entregas (29/11)

Para ADMIN e INSTRUCTOR, los roles que califican (`assessment.grade`): lo mismo que
`/cohortes/[id]/actividades` en la web, con las entregas de todas las cohortes juntas. Decisión:
`PRODUCT_DECISIONS.md`, «Entregas: validar antes de subir, y revisarlas y hacerlas desde la app».

- **Pestañas por rol:** ADMIN, «Mensajes», «Solicitudes», «Entregas» y «Cuenta»; OPERATIONS, sin
  «Entregas»; INSTRUCTOR, «Entregas» y «Cuenta» (sin chat ni solicitudes, que no son de su rol).
- **Bandeja:** `GET /api/cohorts/submissions?estado=`, con «Por revisar», «Devueltas» y
  «Aprobadas»; la más antigua primero. Cada fila: estudiante, tema, cohorte y cuánto hace.
- **Detalle:** `GET /api/cohorts/[cohortId]/submissions/[id]`. Instrucciones plegadas, las
  respuestas pregunta por pregunta y el archivo, que abre el visor del teléfono.
- **Decidir:** `PATCH` del mismo recurso. «Aprobar» en un toque; «Devolver» abre una hoja con el
  comentario, que es obligatorio. Después pasa sola a la siguiente por revisar, o vuelve a la
  bandeja si no queda ninguna. Lo ya decidido se lee con su estado y sin botones.
- **Aviso:** el push `submission_received` abre la entrega; su `href` lleva `?actividad=<id>`, que
  la web también abre.

Con Fluxus 0.4.0 (29/11): `Segmented` con las que esperan en «Por revisar», `List` con tirar
para actualizar, y «Devolver» y «Aprobar» en el pie de `Screen`. Pendiente: el número en la pestaña.

### M2 — Estudiante

Reglas de todas las pantallas (Jhonny, 27/11): lo pulsado que llama al servidor devuelve su
promesa y espera solo (`useAsyncPress` de `@fluxus-ui/native`); lo que cambia de contenido pasa por
`Swap`; mientras carga, `Skeleton` con la forma de lo que viene; un error, `Message` con
«Reintentar»; sin conexión, lo mismo con el texto de red, y lo ya cargado se queda a la vista. La
app no decide acceso, progreso ni cartera: pinta lo que dice el servidor.

Navegación: «Mi ruta» es el inicio del estudiante (`app/aprender/(ruta)/index.tsx`); los Avisos
se abren desde la campana de su cabecera, con las no leídas encima (30/11). Pagos y Perfil son
pestañas (Calendario, oculta desde el 1/12); las Constancias y «Mis documentos» (15/12), en Perfil. Un `href` del servidor que la app tiene se abre en la app (`apps/mobile/src/links.ts`); el
resto, en el navegador de la app (`src/ui/browser.tsx`); una dirección que no es web (`mailto:`,
`tel:`), en el sistema. Lo pulsado espera mientras el navegador está abierto y, si no se pudo
abrir, lo dice un aviso (`Toast`) desde un solo sitio.

Portadas (19/12): cada etapa de «Mi ruta» lleva encima la portada del componente si el equipo la
subió (`coverUrl`, «Editar» en `/contenido/programas`), en banda 2:1, decorativa y apagada si está
bloqueada; si no carga, no deja hueco. Como en la web, sin portada no hay nada en su lugar.

| Pantalla               | Endpoint                                                                                                                                             | Piezas                                                                                                                                                                                                                                                                                               | Estados propios                                                                                                                                                                                                                                                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mi ruta                | `GET /api/learn/enrollments` (el selector, si hay más de una) y `GET /api/learn/cohort?enrollmentId=` (`apps/web/app/api/learn/cohort/route.ts:15`)  | `Select`, `Card`, `Progress`, `Accordion` por etapa, `ListItem` por paso, `Badge`, `EmptyState`                                                                                                                                                                                                      | Cada `gate` (`cohort.service.ts:35`) con el texto de `learn.gate.*`; etapa bloqueada, por fecha o por cuota (`learn.moduleAccess.*`); paso bloqueado por otro (`learn.blockedBy`); `awaitingPlan` y `partnerFunded` en un `Message`; examen → abre la web; actividad → el tema (29/11)                                   |
| Tema                   | `GET /api/learn/lessons/[assignmentId]` (`…/route.ts:15`) y `POST …/evidence` (`…/evidence/route.ts:26`)                                             | WebView a la altura de su contenido, `Accordion` de transcripciones, `Button` anterior y siguiente                                                                                                                                                                                                   | Cada `gate` del tema (`lesson.service.ts:42`, `learn.lesson.gate.*`); `justCompleted` → `Message` de éxito; entrega → la actividad, en el tema (29/11)                                                                                                                                                                   |
| Notificaciones         | `GET /api/notifications` (`route.ts:19`), `PATCH …/[id]/read` (`[notificationId]/read/route.ts:15`), `PATCH …/read-all` (`read-all/route.ts:13`)     | `ListItem` agrupado por día (Hoy, Ayer, fecha), `Badge` «Sin leer», `Button` «Marcar todas como leídas», `EmptyState`                                                                                                                                                                                | Pulsar un aviso lo marca leído y abre su `href` (en la web son dos controles, «Ver» y «Marcar leída»: `components/organisms/notification-list/NotificationList.tsx`); el `href` que la app tiene (`src/links.ts`) se abre en la app, el resto en la web                                                                  |
| Pagos                  | `GET /api/learn/account` (`route.ts:8`)                                                                                                              | `Card` por matrícula, `Badge` del estado, `ListItem` por cuota, `Disclosure` de pagos                                                                                                                                                                                                                | Solo para consultar (30/11): en la app no se paga ni hay enlaces para pagar (reglas de pago de Apple 3.1.1/3.1.3 y de Google Play); se paga como antes, por la web, la transferencia o el asesor. 404 → «No tienes cuentas por pagar»                                                                                    |
| Calendario             | `GET /api/learn/calendar` (`route.ts:11`)                                                                                                            | `ListItem` en «Hoy», «Próximos 7 días» y «Después» (los mismos cortes que `aprender/calendario/page.tsx:86-100`, por día en Bogotá), `Disclosure` de lo pasado, `Badge` «Hecho», `Button` «Unirse»                                                                                                   | «Unirse» solo con `joinable` y `href` del servidor; si no, «El enlace se activa 15 minutos antes»; el fin de acceso, una vez arriba; un cuestionario abre la web; vacío                                                                                                                                                  |
| Constancias            | `GET /api/learn/certificates` (`route.ts:11`)                                                                                                        | `ListItem` por constancia, `Badge` del tipo y «Revocada»                                                                                                                                                                                                                                             | Pulsar abre `/certificado/[code]` de la web (verificar, compartir, PDF); vacío. «Certificado de estudios» y el grado se piden y se pagan en la web; desde el 15/12, «Tus trámites» (`GET /api/learn/service-requests`) se consulta aquí: código, estado y lo pendiente, sin botón ni enlace de pago (decisión del 30/11) |
| Mis documentos (15/12) | `GET /api/documents?personId=`, `POST /api/documents/upload` y `POST /api/documents`, `GET /api/documents/[id]?as=url`, `DELETE /api/documents/[id]` | `ListItem` por documento (tipo, fecha, «lo subió el equipo»); al pulsar, `BottomSheet` con «Abrir» (URL firmada en el navegador de la app) y «Borrar» (`ConfirmDialog`); `Select` del tipo, `TextField` del nombre y el mismo selector de las entregas (foto, fotos en un PDF o un PDF), hasta 20 MB | Se abre desde Perfil, bajo Constancias (`app/aprender/(ruta)/documentos.tsx`); vacío                                                                                                                                                                                                                                     |
| Perfil (30/11)         | `GET /api/me/profile` (los datos y las matrículas) y, para salir, el de la sesión                                                                    | Cabecera con foto, `Section` «Mi programa», «Mis datos», «Ajustes» y «Seguridad»; `Segmented` de apariencia, interruptor de transcripción                                                                                                                                                            |
| Olvidé mi contraseña   | `POST /api/auth/recover` (`recover/route.ts:19`)                                                                                                     | `TextField`, `Button`, `Message`                                                                                                                                                                                                                                                                     | Desde la pantalla de acceso; responde siempre lo mismo (`:34`) y el enlace del correo vuelve a la web (`:28-29`); 429 con su texto                                                                                                                                                                                       |

**Con Fluxus 0.4.0** (29/11; `ALBA móvil — diseño de flujos`):

- **Mi ruta:** el avance del programa y, debajo, el azulejo «Seguir con ‹tema›» (`Tile`, `lg`).
  Cada etapa es un `StepsStage` («3 de 12», candado y el motivo si está cerrada) con sus pasos
  en `Steps` (hecho, el siguiente, bloqueado). Solo la etapa en curso llega abierta; las demás,
  con «Ver los N pasos»: cada paso anima tres vistas (Fluxus `SPEC.md` §15.15). Tirar actualiza.
- **Avisos:** una `List` con una sección por día y tirar para actualizar.
- **Mi cuenta:** debajo de los pagos, `Section` «Más» (Constancias) y «Sesión» (Salir). «Salir»
  deja la cabecera de Mi ruta.

**El tema** (`app/aprender/(ruta)/tema/[id].tsx`):

- El HTML del servidor, ya saneado, en una `react-native-webview` a la altura de su contenido
  (la página manda su alto), dentro del scroll de la pantalla; `baseUrl` es la web, para que
  las rutas relativas y el Vimeo funcionen como allí. Un enlace del tema abre el navegador de la
  app. El CSS sale de los tokens del tema (claro u oscuro) y escala con la letra del sistema
  (`PixelRatio.getFontScale`; `textZoom` en Android).
- **La evidencia la mide la app y la decide el servidor**, como
  `apps/web/app/(student)/aprender/tema/[assignmentId]/evidence-recorder.tsx`: segundos con la
  pantalla a la vista y la app en primer plano, el final del contenido a la vista, la posición y
  la duración del video de Vimeo (el script de la WebView escucha `playProgress`/`timeupdate`) y
  la transcripción abierta y leída hasta el final. Se manda cada 20 s si algo cambió, al
  instante al encenderse una bandera o al cruzar el video el 90 %, y al salir o pasar a segundo
  plano; lo que no llegó se manda en el siguiente envío. `justCompleted` → «Tema completado».
- Un examen se abre en la app (18/12, abajo). Un tema con actividad la tiene debajo del contenido (29/11, abajo).
- Anterior y siguiente: los de `navigation`; uno bloqueado dice por qué.

**La actividad** (29/11; `src/learn/Activity.tsx`). Decisión: `PRODUCT_DECISIONS.md`, «Entregas:
validar antes de subir, y revisarlas y hacerlas desde la app».

- Lo que pide el autor (`activity.html`, en texto) y, según `activity.accepts`: con enunciados y
  archivo, «Escribir las respuestas» o «Subir mi hoja resuelta»; si solo admite una forma, esa.
- **Escribir:** un campo por enunciado y «12 de 23 respondidas». Sin enunciados, un texto.
- **Subir:** «Tomar foto», «Elegir fotos» (hasta 10) o «Archivo PDF» (`expo-image-picker`,
  `expo-document-picker`). Cada foto pasa a JPEG de 2000 px (`expo-image-manipulator`); varias se
  juntan en un PDF (`pdf-lib`, como la web). Hasta 50 MB.
- **Enviar:** el botón dice qué falta. Al pulsar: `POST …/submission` con `dryRun` (nada se sube si
  la entrega no pasa), luego `POST /api/media/upload`, la subida a la URL firmada,
  `POST /api/media/[id]/confirm` y la entrega. El motivo de un rechazo, en español, sobre el botón.
- **Estado:** en revisión (se puede corregir mientras nadie la revise), devuelta (el comentario
  arriba y lo enviado para corregir) o aprobada. Al enviar con aprobación automática, «Tema
  completado» y el siguiente tema.
- **No se guarda** el borrador al cerrar la app (no hay almacenamiento local aprobado); en la web, sí.

**Pedir que lo habiliten y «Tu bachillerato» (18/12, Kris):** en Mi ruta, sin nada que retomar y con
el siguiente componente bloqueado (`upcoming.unavailableReason = 'LOCKED'`), una tarjeta lo pide
(`GET` y `POST …/modules/[moduleId]/request`) o, si lo abre una cuota, lleva a Pagos. Debajo, «Tu
bachillerato» (`GET /api/learn/continue`): sin grado, el selector; con grado, la ruta bloqueada y
«Hablar con un tutor» (`POST`, abre WhatsApp con el mensaje). **En la app no se paga**: las
tiendas exigen su sistema de cobro para contenido digital (inferencia, sin revisar con Apple ni
Google); el cobro sigue por el link del tutor o la web.

**Exámenes (M3, 18/12):** `/examen/[id]` y `/examen/intento/[id]`, encima de las pestañas como el
modo tarea de la web (`app/(examen)`). La previa (`GET /api/learn/assessments/[id]`): qué esperar,
intentos, historial, empezar o continuar y, sin intentos y sin aprobar, «Pedir otra oportunidad» con
WhatsApp. El intento (`GET /api/learn/attempts/[id]`): una pregunta por vista con índice, avance,
reloj con la hora del servidor (avisa a los 5 y al último minuto), respuestas que se guardan solas
(`useAutosave`: una a la vez, el texto a los 800 ms, reintento al volver y cada 15 s; un 410 recarga)
y «Revisar y entregar», que dice lo que falta. El resultado según la política, con la revisión
pregunta por pregunta si la deja ver, y qué sigue. El HTML de preguntas y opciones va en texto.

**Fuera de M2:** publicar en las tiendas (M4); registro, catálogo, opinión, pedir certificado,
reportar un problema y biblioteca.

### Marca y movimiento (30/11)

Decisión: `PRODUCT_DECISIONS.md`, «App: la marca en las pantallas, el perfil del estudiante y el
movimiento». Lienzo: «ALBA móvil — branding».

- **Cabecera de marca** (`src/ui/brand.tsx`): el bloque `app.brand.navy` llega hasta arriba, bajo
  la barra del sistema (que va en claro mientras la pantalla está a la vista), con el logo blanco,
  el título en Lexend y lo que la pantalla ponga dentro (el avance, un número). La cierra una ola
  del color de la página con una línea `app.brand.yellow`: en oscuro, la ola es del fondo oscuro.
  Al tirar para actualizar, por encima de la cabecera se ve azul marino, no la página.
- **Dónde:** Acceso (con foto), Mi ruta («Hola, ‹nombre›», el programa y el avance), Pagos, Perfil
  (con foto), Calendario, Avisos, Mensajes, Solicitudes, Entregas (cuántas esperan) y la Cuenta
  del equipo (con foto). El tema, el chat, la revisión de una entrega y las Constancias, no: son
  pantallas de trabajo o se abren encima, con «Volver».
- **Perfil:** el programa de cada matrícula (estado y «Acceso hasta»), los datos de la persona de
  solo lectura con «¿Algún dato está mal? Escríbenos» (la página de contacto de la web), los
  ajustes y «Cambiar contraseña» (la recuperación de la web). Al final, Salir y la versión.
- **Ajustes, en el teléfono** (`expo-secure-store`, que ya guarda la sesión): **apariencia**
  (Sistema, Claro, Oscuro: el `mode` de `ThemeProvider`) y **transcripción siempre abierta** (las
  transcripciones del tema llegan abiertas). No viajan con la cuenta, como en la web.
- **Movimiento (F3, `src/ui/brandMotion.tsx`):** un reloj de 1 s por cabecera y cada parte en su
  tramo. La ola corre y se asienta con un rebote leve (0–500 ms) y su línea amarilla se destapa de
  izquierda a derecha (180–700 ms); el título entra desenfocado (120–440 ms) y lo de dentro de la
  cabecera, 70 ms después; la barra de avance se llena (380–980 ms). Solo transform, opacidad y
  anchos: nada de `animatedProps` en el SVG. **Tema completado:** al completarse, al final del tema,
  una tarjeta azul marino donde el sol del logo sale tras tres olas; el teléfono vibra (éxito) y el
  lector lo anuncia. Una vez por pantalla y sesión (la llave es la pantalla); con movimiento
  reducido (Reanimated lo lee al arrancar la app), nada se mueve. **Desenfoque:** en iOS `filter` no
  tiene `blur`; va un velo de `expo-blur` (`tint="dark"`) encima que baja de 30 a 0 y se quita al
  terminar. En Android solo aparece y sube. En las pruebas la marca no se mueve
  (`jest.setup.js` fija `src/ui/quiet.ts`), salvo en `brandMotion.test.tsx`.

### Push (27/11; estudiante, 28/11)

Decisión: `PRODUCT_DECISIONS.md`, «Notificaciones push: sobre la campana, con Expo». Un push es la
entrega de un aviso de la campana: nace en `notify` y nada más lo crea.

- **Chat como WhatsApp (29/11):** cada mensaje de un chat tomado (`conversation_message`) a quien lo
  atiende, a cualquier hora, si no tiene ese chat abierto; al abrirlo, sus avisos quedan leídos.
  Con la app abierta, el aviso del chat a la vista no se muestra (`src/push/push.ts`).
- **Qué avisa al equipo:** mensajes (`conversation_message`, `conversation_waiting`), solicitudes
  (`enrollment_requested`, `unlock_requested`, `attempt_requested`) y, desde el 29/11, entregas por
  revisar (`submission_received`, por el canal de solicitudes), en horario de asesores
  (`advisorsOpen`).
- **Qué avisa al estudiante:** pagos (`payment_confirmed`, `payment_failed`, `overdue_reminder`,
  `installment_due_soon`, `agreement_signed`) y aprendizaje (`enrollment_created`, `module_unlocked`, `lesson_reopened`,
  `submission_approved`, `submission_returned`, `attempt_graded`, `attempt_granted`,
  `request_dismissed`, `certificate_issued`, `live_session_soon`), de 7:00 a 21:00 de Bogotá.
  Solo a quien abre la app como estudiante: con rol de operación o administración, no.
- **Fuera de horario,** solo la campana; no se envía después. El job diario corre a las 7:00 de
  Bogotá (`apps/web/vercel.json`, `0 12 * * *` desde el 28/11) para que sus avisos caigan en el
  horario del estudiante.
- **Preferencias:** las del sistema. Un canal de Android por categoría (`mensajes`,
  `solicitudes`, `pagos`, `aprendizaje`), que se apaga en Ajustes; en iOS, el interruptor general.
- **WhatsApp al asesor:** sigue saliendo además del push (Jhonny, 28/11).
- **Qué muestra:** el título y el texto del aviso, también con la pantalla bloqueada. El toque
  lleva al `href` del aviso y lo deja leído en la campana (`src/push/PushTaps.tsx`).
- **Sin contador en el icono:** la app del equipo no tiene campana donde bajarlo.
- **Permiso:** se pide con un botón (`src/push/PushCard.tsx`) en la bandeja y en Cuenta (equipo) y
  en Mi ruta (estudiante), no al abrir la app. Android necesita antes sus canales.
- **Dispositivo:** con permiso, la app guarda su token de Expo al entrar (`PUT /api/push/devices`,
  `src/push/push.ts`). Antes de cerrar sesión lo borra (`DELETE`) y se da de baja del servicio de
  push, haya red o no: un teléfono sin sesión no recibe avisos.
- **Entrega:** una fila por aviso y teléfono (`PushDelivery`). Se envía al crear el aviso; el cron
  de cada minuto reintenta (hasta cinco veces, cada vez más tarde) y lee los recibos. Un token
  que Expo da de baja se borra.

**Credenciales (28/11):** proyecto de EAS `jhonnyq/alba-futuro-educativo`; identificador
`com.albafuturoeducativo.app` en las dos plataformas. Android: app en el proyecto de Firebase
`alba-futuro-educativo` (`apps/mobile/google-services.json`) y su cuenta de servicio en EAS para FCM
v1. iOS: App ID con Push Notifications en el equipo de Apple `QL4RRHD3G9` y la clave de APNs del
equipo en EAS. Expo Go no recibe push: hace falta un build (`eas.json`, perfil `development`).
**Visto (28/11):** en Android, con el development build, contra producción (Jhonny). **Falta:** iOS.

## Producción

Plan y diagnóstico: `PRODUCT_DECISIONS.md`, «App: camino a producción» (28/11). No hay ambiente
de pruebas: todo build apunta a producción (`src/api.ts`).

### Fase 1 — Estabilizar (28/11)

- **Abrir sin conexión:** la sesión no se pierde (tabla de M0, «Sin conexión al abrir»;
  `src/SessionProvider.tsx`, `src/ui/Offline.tsx`). Solo un 401 es «sin sesión».
- **Pantalla que falla:** cada raíz de pestaña y la raíz de la app exportan `ErrorBoundary`
  (`src/ui/ErrorScreen.tsx`): «Algo falló en esta pantalla» y «Reintentar». Las demás pestañas
  siguen. Trae su propio tema, porque la que falla puede ser la raíz.
- **Reporte de caídas:** `@sentry/react-native` (`src/monitoring.ts`). Solo con
  `EXPO_PUBLIC_SENTRY_DSN` y fuera de desarrollo. Sin datos personales (`sendDefaultPii: false`,
  sin grabación de sesión) y sin los `ApiError`: un fallo de red o del servidor no es una caída,
  y su mensaje puede traer un nombre.
- **Actualizaciones por aire:** `expo-updates`, con `runtimeVersion` por huella (`fingerprint`)
  y un canal por perfil (`preview`, `production`, en `eas.json`). Una actualización solo llega a
  los builds con la misma parte nativa. Se baja al abrir y entra en el siguiente arranque.
  Publicar: `eas update --channel production --environment production --message "…"`.
- **Tiendas:** sin modo tableta en iOS para la 1.0 (`ios.supportsTablet: false`) y sin cifrado
  propio que declarar (`ios.config.usesNonExemptEncryption: false`).

- **Marca:** el isotipo en vector está en `assets/brand/` (`alba-mark.svg` y su versión de un
  color), trazado de los PNG de la web con el borde como círculo exacto (Jhonny, 28/11). De él
  salen, con `rsvg-convert`:
  - `assets/icon.png`: 1024 px, sin transparencia, isotipo de 720 px sobre blanco;
  - `assets/adaptive-icon.png` y `adaptive-icon-mono.png`: 1024 px, isotipo de 540 px, dentro de
    la zona segura de Android (66 de 108 dp); fondo `#FFFFFF`;
  - `assets/splash-icon.png`: el isotipo a 1024 px; se pinta a 160 de ancho sobre
    `surface.page` (`#f3f5f8` en claro, `#0b1220` en oscuro);
  - `assets/notification-icon.png`: 96 px, blanco, para la barra de Android; color `#057FFB`.
- **Arranque:** la pantalla de arranque (`expo-splash-screen`) se queda hasta que hay letra
  (`app/_layout.tsx`); la quita también la pantalla de error de la raíz.

**Falta de la fase 1:** los mapas de código en Sentry (plugin de `app.json` y
`getSentryExpoConfig` en `metro.config.js`: necesitan la organización y el proyecto de Sentry, y
`SENTRY_AUTH_TOKEN` en EAS). Sin ellos una caída llega, pero con el código minificado. Las
variantes oscura y teñida del icono de iOS: hoy las genera el sistema.

## Tema

`apps/mobile/theme/alba.tokens.json` es el tema de ALBA en el formato de Fluxus, escrito con los
valores exactos de `packages/design-tokens/src/values/light.ts` y `dark.ts` (convertidos a OKLCH
con `fluxus/packages/ui/scripts/hex-to-oklch.mjs`, que comprueba que vuelven al mismo hex).
`apps/mobile/theme/alba.ts` se genera con
`node ~/development/fluxus/packages/ui/scripts/build-native-tokens.mjs --theme … --out …`, que
pasa el validador de contraste de Fluxus. No se edita a mano. Equivalencias: `03-ui/tokens.md`,
«Tema nativo».

Los tokens de ALBA sin sitio en Fluxus van en el mismo tema bajo `app.` (SPEC de Fluxus §15.9),
con los valores del contrato: `app.surface.note`, `app.status.locked.{base,muted,on-base}` y
`app.brand.{yellow,on-yellow}`. Se leen con `useTheme<typeof theme>()`, que da las claves
exactas: una mal escrita no compila.

**Claro y oscuro:** siguen al sistema (`userInterfaceStyle: "automatic"` en
`apps/mobile/app.json`; en Android lo aplica `expo-system-ui`, aprobado el 27/11), salvo que el
estudiante elija otra en Perfil (30/11).

**Marca (30/11; paleta ALBA desde el 2/12):** `app.brand.navy` (`#0D2B5B`), `app.brand.blue`
(el `accent.base` claro, `#2563EB`), `app.brand.sky` (`#60A5FA`, solo en las olas) y
`app.brand.on-navy`/`on-navy-muted` para el texto sobre el azul marino. Iguales en claro y oscuro,
como el amarillo. Salen de `packages/design-tokens` como el resto (`03-ui/tokens.md`, «Tema
nativo»).

**Letra:** Atkinson Hyperlegible Next en tres caras estáticas (400, 600, 700) sacadas del mismo
variable de la web (`apps/web/app/fonts/README.md`), cargadas con `expo-font` y pasadas a
`<ThemeProvider fonts>`. **Lexend** (600 y 700, estáticas, de `github.com/googlefonts/lexend`, OFL)
solo en los títulos de marca (30/11).

## Accesibilidad

El contrato de `03-ui/accesibilidad.md`, sección «App móvil», sin rebaja.

## Lo que solo se comprueba en un teléfono

Jest no ejecuta código nativo ni pinta. Por fase, en iOS y Android: VoiceOver y TalkBack
recorren cada control con su nombre y su estado; la letra del sistema al 200 % no recorta nada;
el movimiento reducido corta las animaciones; las tres pruebas de la sesión.
