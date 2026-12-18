# 04 — Acceso, capacidades y cartera

Este documento manda sobre cualquier implementación. Si el código y este doc difieren,
el código está mal.

## 1. Capacidades con alcance, nunca rol suelto

Ningún endpoint ni componente pregunta `role === 'INSTRUCTOR'`. Se pregunta por una
capacidad **sobre un recurso**. Pertenecer a la misma institución no basta: un estudiante
de la cohorte A no lee un tema de la cohorte B, y un contacto de aliado no ve la cartera
de otra cohorte.

**SSOT**: `packages/domain/src/capabilities.ts`

```ts
type Scope = { institution: true } | { cohortId: string } | { enrollmentId: string } | { partnerId: string }

resolveCapabilities({
  memberships, enrollments, guardianships, partnerContactOf,
  accountStatusByEnrollment, restrictionPolicy, now,
}): Map<Capability, Scope[]>
```

`withCapability(cap, { load, scopeOf })` carga el recurso por id, calcula su alcance y
verifica que esté entre los permitidos. El serializador quita después lo que el rol no
debe ver; **no es** el mecanismo de autorización, es la segunda línea.

| Capacidad              | Quién la tiene                                                                                                                                                                                                                                  | Alcance               |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `lesson.read`          | Estudiante con matrícula activa; instructor; admin. (Acudiente: nunca — mira, no estudia; decisión 7 revisada el 23/9)                                                                                                                          | cohorte / institución |
| `lesson.progress.own`  | **Solo** el estudiante de la matrícula: genera evidencia e intentos                                                                                                                                                                             | matrícula             |
| `lesson.author`        | Instructor del programa, admin                                                                                                                                                                                                                  | institución           |
| `lesson.publish`       | Instructor con permiso de publicación, admin                                                                                                                                                                                                    | institución           |
| `assessment.take`      | Estudiante con matrícula activa                                                                                                                                                                                                                 | matrícula             |
| `assessment.grade`     | Instructor, admin: calificar abiertas                                                                                                                                                                                                           | cohorte               |
| `progress.read.cohort` | Operaciones, admin, instructor; contacto de aliado para su cohorte                                                                                                                                                                              | cohorte               |
| `progress.override`    | Operaciones, admin: marcar un tema completado con motivo (auditado)                                                                                                                                                                             | cohorte               |
| `progress.read.ward`   | **Fase C (23/9)**: acudiente sobre cada matrícula de sus pupilos (`Guardianship`). Solo lectura: avance, exámenes con la nota que el estudiante ya puede ver (`reviewPolicy`), notas. Nunca `lesson.read` ni `assessment.take`                  | matrícula             |
| `score.read.own`       | Estudiante. **Sobrevive al vencimiento del acceso** e incluye certificados                                                                                                                                                                      | matrícula             |
| `accommodation.manage` | Coordinación de inclusión, admin                                                                                                                                                                                                                | institución           |
| `billing.manage`       | Operaciones, admin                                                                                                                                                                                                                              | institución           |
| `billing.read.own`     | Quien paga: estudiante adulto (`payerType PERSON`), contacto del aliado si `payerType PARTNER`; **desde el 23/9** también el acudiente con `isFinancialResponsible` sobre la matrícula del pupilo si `payerType PERSON`. Incluye pagar en línea | matrícula / aliado    |
| `people.manage`        | Operaciones, admin: personas, vinculaciones, acudencias, invitaciones, consentimientos en papel                                                                                                                                                 | institución           |
| `cohort.manage`        | Operaciones, admin: cohortes, matrículas y su ciclo de vida, asignaciones, aliados                                                                                                                                                              | institución           |
| `institution.manage`   | Admin: programas, módulos, asignaturas, políticas, auditoría, importación                                                                                                                                                                       | institución           |

En Valida YA hoy solo hay administradores. El rol `INSTRUCTOR` existe para cuando haga
falta; el MVP funciona con `ADMIN` + `OPERATIONS`. `INCLUSION_COORDINATOR` es un rol, no
una pantalla: el admin edita ajustes con el mismo formulario.

Test obligatorio por endpoint con recurso en la URL: **"misma institución, otra cohorte → 403"**.

## 2. La mora y el acceso a la educación

**Para estudiantes menores de edad la regla es absoluta.** La Corte Constitucional, desde
la **SU-624 de 1999** y de forma sostenida (**T-666 de 2013**, entre otras), tiene establecido
que una institución educativa privada **no puede** excluir a un menor de clases por mora,
ni retener certificados o notas como presión de cobro, ni condicionarlos al pago. Para
cobrar tiene la vía civil o ejecutiva.

Por eso, para una matrícula con `isMinorAtEnrollment = true`, las capacidades
`lesson.read`, `assessment.take`, `score.read.own` y la expedición de certificados **nunca
se suspenden por cartera**, y ningún flag de `RestrictionPolicy` puede tocarlas.

**Para estudiantes adultos la relación es más contractual**, y suspender el acceso por no
pago es, en principio, más defendible. **No está verificado con asesoría jurídica.** Hasta
que lo esté:

- `RestrictionPolicy` **no tiene** un flag de suspensión de contenido. No existe como columna.
- Cuando un abogado confirme que procede para adultos, se añade
  `suspendContentAccessForAdults`, que solo aplicará a matrículas con
  `isMinorAtEnrollment = false`, exigirá acuerdo de pago ofrecido previamente, y quedará
  auditado. Es una decisión de Jhonny con respaldo jurídico, no un PR.

> No somos abogados. Lo que sí decidimos como producto es que la plataforma no ofrece un
> botón que un cliente pueda usar contra un menor.

## 3. Lo que sí puede restringirse hoy

`RestrictionPolicy` es por institución, con todo apagado por defecto. Operaciones debe
activar cada flag conscientemente; cada activación queda en `AuditLog`.

| Flag                            | Qué hace                                                                                                                                                                                                     | Riesgo  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| `requireAgreementForNextCohort` | Al matricular en una cohorte nueva, exige `PaymentAgreement` vigente si hay cuotas vencidas de una matrícula anterior. Se verifica en `POST /api/cohorts/[id]/enrollments`. Nunca afecta la cohorte en curso | Medio   |
| `notifyPayerOnOverdue`          | (No restringe) Recordatorios a quien paga, por correo y en el centro de notificaciones                                                                                                                       | Ninguno |

Se retiró `hideOptionalActivities` (auditoría fase 0): no existe `Lesson.isOptional` ni
actividades de pago aparte; un flag que no hace nada engaña al que lo activa.

### Etapas por cuota (20/11)

No es un flag de `RestrictionPolicy` ni una suspensión: es qué **abre** cada cuota. Al crear el
plan, operación puede decir qué componentes habilita cada cuota (`Installment.unlockModuleIds`);
por defecto, ninguno.

- Al quedar la cuota `PAID` (`confirmPayment`), sus componentes se habilitan solos
  (`openPaidStages`: `EnrollmentModule` + `AuditLog` `reason: installment_paid` + aviso
  `module_unlocked`).
- Un componente con cuota está bloqueado hasta ese pago, también si es el primero de la ruta.
  Habilitarlo a mano desde la ficha de la matrícula sigue valiendo.
- **Nunca para un menor**: con `isMinorAtEnrollment = true` la lista no se guarda al crear el
  plan y no se lee al calcular el acceso (`stageInstallments`).
- **Sin plan todavía** (programa de pago, adulto, sin `PaymentPlan`): no hay `billing.read.own`,
  así que no ve «Mis pagos»; el inicio lo dice en el módulo de la cuota (`CohortOutline.awaitingPlan`,
  `NoPlanTile`). Sus componentes bloqueados se piden al equipo.
- **Nunca cierra**: una cuota vencida, un pago anulado o una cuota `VOID` no bloquean lo ya
  habilitado. Lo que la persona ya había empezado al crear el plan queda habilitado.
- En un acuerdo de pago, las etapas de las cuotas anuladas pasan a las cuotas nuevas, en orden.

**Plan hasta el grado (18/12, Kris).** Al crear el plan, «Fecha de grado» (opcional) muestra cuántas
cuotas caben hasta esa fecha, incluida, con cada periodicidad desde el primer vencimiento
(`installmentsUntil`, `features/billing/plan-fit.ts`). «Ajustar» pone las que caben con la periodicidad
elegida, sin pasar del número de componentes de la ruta, y reparte los componentes en orden: uno por
cuota si alcanzan; si no, las primeras abren uno más (`spreadStages`). Solo rellena el formulario: no
guarda la fecha de grado ni cambia cómo se crea el plan.

**Pagar el componente al pedirlo (1/12).** Una cuota también puede nacer de una solicitud `UNLOCK`
(`component-charge.service.ts`): el estudiante pulsa «Pagar {monto} y seguir», que pide y paga (desde
el 14/12 va primero y «Prefiero pedírselo a mi tutor» queda debajo; antes era una casilla «Quiero
pagar en línea»), o el equipo pide el link desde `/solicitudes`. Se ofrece solo a un adulto, con Bold configurado, con un precio
`PER_MODULE` vigente (`currentPriceFor`, con el grado del componente) y sin plan o con un plan
`PERSON` sin aliado cuyo precio es `PER_MODULE`. Si ya hay una cuota abierta que abre ese
componente, se usa esa; si no, se crea una por el precio, con vencimiento ese día y
`unlockModuleIds = [componente]` (sin plan, un plan de esa sola cuota con `priceId`), y el total del
plan sube lo mismo. Audita `payment.component_charge`. Descartar la solicitud la anula (`VOID`, el
total baja) solo si no tiene pagos ni un link vigente: un link vivo todavía se puede pagar.

**Cobro rápido desde un chat (14/12, Jhonny).** Con el chat tomado y la persona enlazada, quien
tiene `billing.manage` cobra en un solo link los componentes siguientes
(`quickCheckout`, `component-charge.service.ts`; `POST /api/conversations/[id]/payment-link` con
`components`). Se ofrece solo si la persona **no tiene una cuota pendiente** (esa se cobra con
«Link de pago») y con las mismas condiciones de arriba: adulto, Bold, sin plan o con plan `PERSON`
sin aliado y precio `PER_MODULE`. Los candidatos son, en el orden de la ruta desde el componente de
entrada, los que no están habilitados ni tienen una cuota no anulada que los abra; la lista se
corta en el primero sin precio `PER_MODULE` vigente para su grado y en diez. El equipo elige cuántos
(los `n` primeros, sin saltos): nace **una** cuota por la suma de sus precios, con vencimiento ese
día y `unlockModuleIds` = esos componentes, en el plan o en un plan nuevo de esa sola cuota. Al
pagarse se abren todos (`openPaidStages`). Audita `payment.component_charge` con `quick: true`. La
matrícula es la activa más reciente de la persona que tenga algo que cobrar así. Es un cobro del
equipo: descartar una solicitud `UNLOCK` no lo anula.

Para adultos sigue pendiente la validación jurídica de §2; la decisión de usarlo es de Jhonny
(`PRODUCT_DECISIONS.md`, 20/11).

### Trámites con pago (14/12, Jhonny)

El certificado de estudios y los derechos de grado son un `ServiceRequest` con código de
seguimiento `SOL-0001` (trigger `assign_code`). Los pide la persona desde
`/aprender/certificados`; el grado, solo con una matrícula terminada (`COMPLETED`) de un programa
`BACHILLERATO`. El certificado cuelga de la matrícula activa más reciente o, sin ella, de la última.
Precio: el de `facts.ts` (`certificatePrice`, `graduationFee`). Una sola abierta por persona y tipo
(índice único parcial): pedir otra vez devuelve la abierta.

- **Cobro.** Una cuota del plan de esa matrícula (o de un plan nuevo `PERSON` de esa sola cuota)
  por el precio, con `dueOn` = el día en que vence el plazo de **15 días**: antes no cuenta como
  cuota vencida. Se paga como cualquier cuota (link de Bold desde la solicitud, o pago registrado
  por el equipo en cartera). Al confirmarse el pago que la deja `PAID`, el trámite pasa a `PAID`
  (`syncServiceRequest`, desde `confirmPayment`); si un pago se anula y la cuota deja de estar
  pagada, vuelve a `AWAITING_PAYMENT` (desde `voidPayment`). Un acuerdo de pago no la incluye.
- **Menor o plan de aliado:** sin cuota ni plazo; el equipo registra el pago en la solicitud.
- **Plazo.** El job diario cancela los `AWAITING_PAYMENT` vencidos y anula su cuota (el total del
  plan baja), antes de mirar la mora. No los que tienen un pago registrado o un link de Bold vivo:
  se miran al día siguiente.
- **Desde un chat** (14/12): con el chat tomado y la persona enlazada, quien tiene `billing.manage`
  pide el trámite a su nombre y le envía el link (al chat, dentro de las 24 h, o al correo). Si el
  número no está en su ficha, `people.manage` enlaza el chat por el correo de la cuenta.
- **Desde el bot** (14/12): el pedido de certificado por WhatsApp (solo con el chat enlazado) crea
  el trámite y el bot deja su link de pago, sin pasar por un asesor. Sin pago en línea, o si no se
  puede crear, el chat pasa a la fila como antes.
- **Equipo** (`/solicitudes?seccion=tramites`): «Marcar entregado» (`PAID` → `DELIVERED`),
  «Registrar pago» (solo sin cuota) y «Cancelar» con motivo (no con pagos ni con un link vivo, ni
  uno pagado con su cuota: eso se resuelve en cartera). Cada paso audita `service_request.*` y
  avisa a la persona.

### Cerrado por defecto en programas de pago (24/11)

Adulto (`!isMinorAtEnrollment`) en un programa `PAID` y fuera de la vista de estudiante
(`closedByDefault`, `outline.ts`): todos los componentes empiezan `LOCKED`, también el primero, y
la habilitación aplica aunque la cohorte sea `FREE`. Se abren por `EnrollmentModule` (a mano o al
pagar la cuota) o tema por tema por `EnrollmentLesson` (`PUT …/lesson-access/[lessonId]`). Un tema
abierto lleva consigo sus exámenes; un tema con avance o un examen con intentos sigue abierto
sin fila. El curso sigue en la lista del estudiante. Un menor y un programa `FREE`, sin cambios.

## 4. Estado de cuenta: derivado, por matrícula, con `now`

`Account.status` **se calcula** a partir de las `Installment` de la matrícula (solo pagos
**confirmados** cuentan) y del `PaymentAgreement` vigente. Nunca se escribe a mano. Una
persona con dos matrículas tiene dos estados.

```
PARTNER_PAID  el plan lo paga un aliado; el estudiante no tiene cartera propia
CURRENT       ninguna cuota vencida (OPEN y dueOn < now)
IN_AGREEMENT  hay PaymentAgreement ACTIVE y sus cuotas al día
OVERDUE       al menos una cuota vencida sin acuerdo vigente, o cuota del acuerdo vencida
```

`IN_COLLECTION` se marca a mano por operaciones cuando se inicia cobro externo: es el
único estado escrito, y vive en `PaymentAgreement.status = CANCELLED` + nota; se documenta
en el reporte, no bloquea nada.

**SSOT**: `packages/domain/src/account-status.ts`, función pura con `now` como parámetro.
Cualquier pantalla que muestre "al día" o "con cuota vencida" la llama.

`Installment.status` (`OPEN | PARTIALLY_PAID | PAID | VOID`) sí se persiste: es
`f(Σ pagos confirmados no anulados, amount)` y se recalcula **en la misma transacción** que
confirma o anula un pago. En ningún otro sitio.

## 5. Quién paga

`PaymentPlan.payerType`:

- `PERSON` — el estudiante adulto, o el acudiente responsable si es menor.
- `PARTNER` — un aliado paga la cohorte. El estudiante ve "Tu cohorte la financia una
  entidad aliada" en `/aprender` (decisión 8) y no tiene `/aprender/mi-cuenta`; la cartera
  es del aliado, y su contacto la ve con `billing.read.own` sobre su cohorte.

## 6. Acuerdos de pago

Al firmar un `PaymentAgreement`: las cuotas `OPEN`/`PARTIALLY_PAID` pendientes (salvo la de un
trámite, §3) pasan a `VOID`
y nacen cuotas nuevas con `agreementId`, continuando la numeración. `account-status`
devuelve `IN_AGREEMENT` mientras las cuotas del acuerdo estén al día; si una vence, `OVERDUE`
y se notifica. `FULFILLED` cuando todas están `PAID`. Es la evidencia de ánimo de pago que
la jurisprudencia valora, y quien paga debe verlo reflejado.

Registro en dos pasos: vista previa del calendario pactado → confirmación (WCAG 3.3.4).

## 7. Pagos: manual en dos pasos, o en línea

**Manual** (transferencia, Bre-B, efectivo): `POST /api/billing/payments` crea el pago; la
UI muestra un resumen ("Vas a registrar $300.000 por transferencia a la cuota 3 de
{nombre}") y `…/confirm` lo confirma. Un pago equivocado se **anula** (`voidedAt`,
`voidReason`, auditado) y la cuota y el estado se recalculan. Nunca se edita ni se borra.

**En línea** (Bold desde el 18/11; antes Wompi): el estudiante elige la cuota en
`/aprender/mi-cuenta` → `POST …/pay` crea un link de pago de Bold por lo pendiente (un solo
pago, vence en 1 h; queda en `PaymentLink` y se reutiliza mientras siga vigente) y redirige a
él. El pago se registra cuando Bold dice que el link está pagado, y eso se le pregunta al volver
del pago (`?pago=`), al llegar el webhook firmado `POST /api/webhooks/bold` y en el job diario;
el paso del link a `PAID` lo hace una sola vez. Con el monto igual a lo pendiente el `Payment`
se confirma y la cuota se recalcula; con otro monto queda sin confirmar y se avisa a operación.
Los casos, uno por uno, en `06-external-integrations/README.md`. La
comisión de la pasarela la asume quien la institución decida; la UI
muestra ambas opciones y transferencia/Bre-B siguen costando cero.

## 8. Ciclo de vida de la matrícula

```
ACTIVE ──(completó: enrollment-completion.ts)──▶ COMPLETED
ACTIVE ──(retiro por operaciones, con motivo)──▶ WITHDRAWN
```

"Acceso vencido" **no es estado**: es `accessUntil < now` sobre una matrícula `ACTIVE`, y
lo deriva `packages/domain`. Al vencer, `lesson.read` y `assessment.take` se pierden;
`score.read.own` se conserva. `PATCH /api/cohorts/enrollments/[id]` permite `extend
{ accessUntil }` y `withdraw { reason }` (`cohort.manage`, auditado).

Al retirarse: las cuotas no vencidas pasan a `VOID`; las vencidas permanecen (se cobra el
servicio prestado, no el futuro). Repetir cohorte = nueva matrícula, progreso desde cero,
con `requireAgreementForNextCohort` verificado si aplica.

**Menores**: no se matricula un menor sin `Guardianship` previa; el `Consent` del menor lo
firma un acudiente de esa acudencia. La firma sigue siendo **en papel** y operaciones la
registra (`channel PAPER`, `signedById` = el acudiente); `/familia` (Fase C, 23/9) es de
solo lectura y no firma nada. El
menor no entra a `/aprender` sin `Consent` vigente. Se verifica en el servidor.

**`birthDate` es obligatoria para matricular.** El CSV rechaza la fila sin fecha con motivo.
Nunca se asume adulto.

## 9. Vencimientos y recordatorios: derivados + un job diario

Nada cambia de estado "solo" por el paso del tiempo. Acceso vencido, cuota vencida,
acuerdo incumplido e intento vencido se **derivan** con `now`. Lo único programado es un
job diario idempotente (`POST /api/jobs/daily`, Vercel Cron, `CRON_SECRET`) que:

1. envía recordatorios de cuotas vencidas a quien paga, si `notifyPayerOnOverdue`
   (`Notification` con `dedupeKey` + correo); con la misma política (18/12), un aviso
   `installment_due_soon` por cuota que vence de mañana a 3 días (`DUE_SOON_DAYS`), solo en la
   plataforma y por push, una sola vez (`dedupeKey` por cuota); un plan de aliado no avisa.
   Desde el 18/12 el job cuenta la mora por día de Bogotá, como `isInstallmentOverdue`: la cuota
   que vence hoy no recibe «venció» esa mañana (antes, con `dueOn < now`, sí);
2. avisa a operaciones de acuerdos con cuota vencida;
3. ~~avisa a autores de `convertUntil` a menos de 14 días~~ (RETIRADO 18/9: el campo ya no existe);
4. cierra intentos `IN_PROGRESS` con `deadlineAt < now` (entrega lo guardado y califica);
5. recuerda sesiones en vivo a 24 h y 1 h;
6. emite certificados de módulos y programas completados desde la última corrida;
7. consulta en Bold los links de pago abiertos y concilia pagos en línea sin confirmar.

Cada corrida escribe un `AuditLog` con conteos. Sin colas, sin workers.
