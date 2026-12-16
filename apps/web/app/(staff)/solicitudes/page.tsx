/**
 * `/solicitudes` — lo que piden los estudiantes desde `/aprender` (6/10): inscribirse en un
 * curso de pago o que les habiliten el siguiente componente. SSOT: reference/01-routing/routes.md.
 *
 * Una fila, una decisión, sin salir: quién, qué, desde cuándo y lo que hace falta para decidir
 * (cartera de la matrícula, menor sin acudiente). «Matricular» abre la hoja de la cohorte ya
 * con la persona y el punto de entrada; «Habilitar» es el mismo clic que en la ficha. Hacerlo
 * cierra la solicitud desde donde sea; «Descartar» es lo único que se hace aquí a mano.
 * «Link de pago» (1/12) cobra el componente de un `UNLOCK`: pagado, se habilita solo.
 * «Trámites» (14/12): certificados de estudios y grados con código, en su propia sección.
 */

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import type { Route } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Inbox } from '@/components/atoms/icon';
import { requireCapability } from '@/lib/authz/with-capability';
import { getRequestContext } from '@/lib/authz/request-context';
import {
  countPendingRequests,
  listRequests,
  type StaffRequestRow,
} from '@/features/requests/server/requests.service';
import { Page, PageHeader } from '@/components/templates/page';
import { Breadcrumbs } from '@fluxus-ui/ui/markup';
import { SectionNav } from '@/components/molecules/section-nav';
import { DataTable } from '@/components/molecules/data-table';
import { CardList } from '@/components/molecules/card-list';
import { EmptyState } from '@fluxus-ui/ui/markup';
import { Badge } from '@fluxus-ui/ui/markup';
import { componentOffer } from '@/features/billing/server/component-charge.service';
import { progressByEnrollment } from '@/features/cohorts/server/progress.service';
import { ProgressSummary } from '../personas/progress-summary';
import { EntityLink } from '@/components/molecules/entity-link';
import { staffLinks } from '@/lib/nav/staff-links';
import { EnrollSheet } from '../cohortes/[cohortId]/enrollment-actions';
import {
  countOpenServiceRequests,
  listServiceRequests,
} from '@/features/requests/server/service-requests.service';
import { ServiceRequestsSection } from './service-requests-section';
import {
  DismissAction,
  GrantAttemptAction,
  PaymentLinkAction,
  UnlockAction,
} from './request-actions';

export const metadata: Metadata = { title: 'Solicitudes' };

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ seccion?: string | string[] }>;
}) {
  await requireCapability('cohort.manage');
  const ctx = await getRequestContext();
  const institutionId = ctx.institution.id;
  const { seccion } = await searchParams;
  const procedures = seccion === 'tramites' || seccion === 'tramites-cerrados';
  const closed = seccion === 'cerradas' || seccion === 'tramites-cerrados';
  const now = new Date();

  const [rows, pending, toDeliver, t, format] = await Promise.all([
    procedures
      ? Promise.resolve([])
      : listRequests({ institutionId, status: closed ? 'CLOSED' : 'PENDING', now }),
    countPendingRequests(institutionId),
    countOpenServiceRequests(institutionId),
    getTranslations('requests'),
    getFormatter(),
  ]);
  const tCrumbs = await getTranslations('crumbs');
  const links = staffLinks(ctx.capabilities);
  const header = (
    <>
      <PageHeader
        back={
          <Breadcrumbs
            link={Link}
            label={tCrumbs('label')}
            items={[{ label: t('home'), href: '/inicio' }, { label: t('title') }]}
          />
        }
        overline={t('overline')}
        title={t('title')}
        description={t('description')}
        descriptionFromSm
      />
      <SectionNav
        label={t('tabs.label')}
        items={[
          { href: '/solicitudes', label: t('tabs.open'), count: pending },
          { href: '/solicitudes?seccion=cerradas' as Route, label: t('tabs.closed') },
          {
            href: '/solicitudes?seccion=tramites' as Route,
            label: t('tabs.procedures'),
            count: toDeliver,
          },
          {
            href: '/solicitudes?seccion=tramites-cerrados' as Route,
            label: t('tabs.proceduresClosed'),
          },
        ]}
      />
    </>
  );

  if (procedures) {
    return (
      <Page wide>
        {header}
        <ServiceRequestsSection
          rows={await listServiceRequests({ institutionId, open: !closed })}
          closed={closed}
          personHref={links.person}
          canCharge={(ctx.capabilities.get('billing.manage')?.length ?? 0) > 0}
          now={now}
        />
      </Page>
    );
  }
  // Lo que costaría cobrar cada componente pedido (1/12), solo a quien puede cobrar.
  const canCharge = !closed && (ctx.capabilities.get('billing.manage')?.length ?? 0) > 0;
  const offers = new Map(
    await Promise.all(
      rows.flatMap(({ id, kind, enrollmentId, module }) =>
        canCharge && kind === 'UNLOCK' && enrollmentId
          ? [
              componentOffer({ institutionId, enrollmentId, moduleId: module.id, now }).then(
                (offer) => [id, offer] as const
              ),
            ]
          : []
      )
    )
  );

  // El avance de cada matrícula que pide algo (7/12): habilitar el siguiente componente se
  // decide mirando cómo va en el actual. Solo para quien puede ver el avance.
  const enrollmentIds = rows.flatMap((r) => (r.enrollmentId ? [r.enrollmentId] : []));
  const rowProgress =
    !closed &&
    enrollmentIds.length > 0 &&
    (ctx.capabilities.get('progress.read.cohort')?.length ?? 0) > 0
      ? await progressByEnrollment({ institutionId, enrollmentIds, now })
      : null;

  const when = (iso: string) => (
    <time
      dateTime={iso}
      title={format.dateTime(new Date(iso), { dateStyle: 'long', timeStyle: 'short' })}
    >
      {format.relativeTime(new Date(iso), now)}
    </time>
  );

  // El código de la cohorte, enlazado a ella si quien mira puede abrirla (7/12).
  const cohortLink = (row: StaffRequestRow) =>
    function CohortCode(chunks: ReactNode) {
      return <EntityLink href={links.cohort(row.cohort.id)}>{chunks}</EntityLink>;
    };

  const what = (row: StaffRequestRow) =>
    row.kind === 'ENROLL' ? (
      <>
        <span className="type-body-emphasis text-text block">
          {t('kind.ENROLL', { program: row.cohort.programName })}
        </span>
        <span className="type-caption text-text-muted block">
          {t.rich('kind.ENROLLContext', {
            cohort: row.cohort.code,
            module: row.module.name,
            link: cohortLink(row),
          })}
        </span>
      </>
    ) : row.kind === 'ATTEMPT' ? (
      <>
        <span className="type-body-emphasis text-text block">
          {t('kind.ATTEMPT', { title: row.assessment?.title ?? row.module.name })}
        </span>
        <span className="type-caption text-text-muted block">
          {t.rich('kind.ATTEMPTContext', {
            module: row.module.name,
            cohort: row.cohort.code,
            link: cohortLink(row),
          })}
        </span>
        {row.whatsappAt && (
          <span className="type-caption text-text-muted block">
            {t('kind.wroteOnWhatsApp')} · {when(row.whatsappAt)}
          </span>
        )}
      </>
    ) : (
      <>
        <span className="type-body-emphasis text-text block">
          {t('kind.UNLOCK', { module: row.module.name })}
        </span>
        <span className="type-caption text-text-muted block">
          {t.rich('kind.UNLOCKContext', {
            program: row.cohort.programName,
            cohort: row.cohort.code,
            link: cohortLink(row),
          })}
        </span>
      </>
    );

  // Lo que hace falta saber para decidir, sin abrir otra pantalla.
  const context = (row: StaffRequestRow) => {
    const progress = row.enrollmentId ? rowProgress?.get(row.enrollmentId) : undefined;
    return (
      <>
        {billingContext(row)}
        {progress && (
          <span className="mt-2 block">
            <ProgressSummary progress={progress} compact={{ name: row.person.name }} />
          </span>
        )}
      </>
    );
  };

  const billingContext = (row: StaffRequestRow) => {
    if (row.kind === 'ENROLL') {
      if (row.person.isMinor && !row.person.hasGuardian) {
        return <Badge tone="warning">{t('context.minorNoGuardian')}</Badge>;
      }
      return <span className="type-caption text-text-muted">{t('context.noEnrollment')}</span>;
    }
    if (!row.billing)
      return <span className="type-caption text-text-muted">{t('context.noPlan')}</span>;
    if (row.billing.overdue === 0) return <Badge tone="success">{t('context.upToDate')}</Badge>;
    return (
      <EntityLink
        href={row.enrollmentId ? links.account(row.enrollmentId) : null}
        className="type-caption"
      >
        {t('context.overdue', { count: row.billing.overdue })}
      </EntityLink>
    );
  };

  const actions = (row: StaffRequestRow) => {
    const label = `${row.person.name}: ${
      row.kind === 'ENROLL' ? row.cohort.programName : (row.assessment?.title ?? row.module.name)
    }`;
    const first = row.cohort.modules[0];
    const offer = offers.get(row.id);
    // Por dónde entra: la hoja usa la posición sin grados y el grado con grados.
    const graded = row.cohort.modules.some((m) => m.grade !== null);
    const entry =
      row.module.id === first?.id
        ? ''
        : graded
          ? String(row.module.grade ?? '')
          : String(row.module.position);
    return (
      <div className="flex flex-wrap items-start gap-2">
        {row.kind === 'ENROLL' ? (
          row.cohort.open && row.person.handle ? (
            <EnrollSheet
              cohortId={row.cohort.id}
              disabled={false}
              modules={row.cohort.modules}
              initialHandle={row.person.handle}
              initialStartsAt={entry}
              progression={row.cohort.progression}
              // Lo demás que pidió la misma persona en la cohorte, ya marcado (4/11).
              initialUnlock={rows
                .filter(
                  (r) =>
                    r.kind === 'ENROLL' &&
                    r.status === 'PENDING' &&
                    r.person.id === row.person.id &&
                    r.cohort.id === row.cohort.id &&
                    r.module.position > row.module.position
                )
                .map((r) => r.module.id)}
              triggerLabel={t('actions.enroll')}
              prominent
            />
          ) : (
            <span className="type-caption text-text-muted">{t('actions.cohortClosed')}</span>
          )
        ) : row.kind === 'ATTEMPT' ? (
          <GrantAttemptAction requestId={row.id} title={row.assessment?.title ?? row.module.name} />
        ) : (
          row.enrollmentId && (
            <>
              <UnlockAction
                enrollmentId={row.enrollmentId}
                moduleId={row.module.id}
                moduleName={row.module.name}
              />
              <Link
                href={
                  `/cohortes/${row.cohort.id}/matriculas/${row.enrollmentId}#componentes` as Route
                }
                className="text-text-link min-h-touch type-label inline-flex items-center underline underline-offset-4"
              >
                {t('actions.withDates')}
              </Link>
              {offer && (
                <PaymentLinkAction
                  requestId={row.id}
                  amount={format.number(offer.amount, {
                    style: 'currency',
                    currency: 'COP',
                    maximumFractionDigits: 0,
                  })}
                />
              )}
            </>
          )
        )}
        <DismissAction requestId={row.id} label={label} />
      </div>
    );
  };

  const outcome = (row: StaffRequestRow) => (
    <span className="type-caption text-text-muted">
      {t(`status.${row.status}`, { name: row.resolvedByName ?? t('status.someone') })}
      {row.resolvedAt && <> · {when(row.resolvedAt)}</>}
    </span>
  );

  // En el teléfono, cada solicitud es una tarjeta: quién y desde cuándo, qué pide, lo que hace
  // falta para decidir y los botones a todo lo ancho.
  const card = (row: StaffRequestRow) => (
    <>
      <div className="flex items-start justify-between gap-3">
        <EntityLink
          href={links.person(row.person.code)}
          className="type-body-emphasis min-h-touch inline-flex items-center"
        >
          {row.person.name}
        </EntityLink>
        <span className="type-caption text-text-muted min-h-touch inline-flex shrink-0 items-center">
          {when(row.createdAt)}
        </span>
      </div>
      <div>{what(row)}</div>
      {closed ? (
        outcome(row)
      ) : (
        <>
          <div>{context(row)}</div>
          {actions(row)}
        </>
      )}
    </>
  );
  const caption = closed ? t('captionClosed') : t('caption');
  const empty = (
    <EmptyState icon={<Inbox />} title={closed ? t('emptyClosed') : t('empty')} titleAs="p">
      {closed ? undefined : t('emptyHint')}
    </EmptyState>
  );

  return (
    <Page wide>
      {header}
      {rows.length === 0 ? (
        empty
      ) : (
        <>
          <CardList label={caption} rows={rows} rowKey={(row) => row.id} card={card} />
          <div className="hidden sm:block">
            <DataTable
              caption={caption}
              rows={rows}
              rowKey={(row) => row.id}
              align="top"
              empty={empty}
              columns={[
                {
                  key: 'person',
                  header: t('columns.person'),
                  cell: (row) => (
                    <EntityLink href={links.person(row.person.code)} className="type-body-emphasis">
                      {row.person.name}
                    </EntityLink>
                  ),
                },
                {
                  key: 'what',
                  header: t('columns.what'),
                  // Sin las columnas «Desde» y «Para decidir» (tabla estrecha, en una tableta), van aquí.
                  cell: (row) => (
                    <>
                      {what(row)}
                      <span className="type-caption text-text-muted block [@container_fx-table_(min-width:32rem)]:hidden">
                        {when(row.createdAt)}
                      </span>
                      {!closed && (
                        <span className="mt-2 block [@container_fx-table_(min-width:48rem)]:hidden">
                          {context(row)}
                        </span>
                      )}
                    </>
                  ),
                },
                {
                  key: 'when',
                  header: t('columns.when'),
                  cell: (row) => when(row.createdAt),
                  hideBelow: 'md',
                },
                closed
                  ? { key: 'outcome', header: t('columns.outcome'), cell: outcome }
                  : {
                      key: 'context',
                      header: t('columns.context'),
                      cell: context,
                      hideBelow: 'lg',
                    },
                ...(closed
                  ? []
                  : [{ key: 'actions', header: t('columns.actions'), cell: actions }]),
              ]}
            />
          </div>
        </>
      )}
    </Page>
  );
}
