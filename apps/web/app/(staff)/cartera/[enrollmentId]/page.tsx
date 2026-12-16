/**
 * `/cartera/[enrollmentId]`: cuotas, pagos, acuerdos, historial de una matrícula.
 * SSOT: routes.md (§Operaciones), plan/09 §6.
 */

import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations, getFormatter } from 'next-intl/server';
import { getRequestContext } from '@/lib/authz/request-context';
import { requireCapability } from '@/lib/authz/with-capability';
import { getAccount } from '@/features/billing/server/billing.service';
import { conversationsOfPerson } from '@/features/messaging/server/conversations.service';
import { staffLinks } from '@/lib/nav/staff-links';
import { currentPriceFor, listProgramPrices } from '@/features/billing/server/prices.service';
import { listCohortFormOptions } from '@/features/cohorts/server/cohorts.service';
import { listModuleAccess } from '@/features/cohorts/server/module-access.service';
import { Page, PageHeader, PageSection } from '@/components/templates/page';
import { Breadcrumbs } from '@fluxus-ui/ui/markup';
import { DataTable } from '@/components/molecules/data-table';
import { EmptyState } from '@fluxus-ui/ui/markup';
import { StatCard, StatGrid } from '@/components/molecules/stat-card';
import { Badge } from '@fluxus-ui/ui/markup';
import { StatusBadge } from '@/components/molecules/status-badge/StatusBadge';
import { Alert } from '@/components/atoms/alert';
import { Wallet, TriangleAlert, CalendarClock, CircleCheck } from '@/components/atoms/icon';
import {
  CreatePlan,
  RegisterPayment,
  VoidPayment,
  EditInstallment,
  SignAgreement,
  CancelAgreement,
} from './billing-actions';

export const metadata: Metadata = { title: 'Cartera de la matrícula' };

const LINK = 'text-text-link min-h-touch inline-flex items-center underline underline-offset-4';

export default async function EnrollmentBillingPage({
  params,
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  await requireCapability('billing.manage');
  const ctx = await getRequestContext();
  const { enrollmentId } = await params;

  const [account, options, t, tb, format] = await Promise.all([
    getAccount({ institutionId: ctx.institution.id, enrollmentId }),
    listCohortFormOptions(ctx.institution.id),
    getTranslations('billing'),
    getTranslations('crumbs'),
    getFormatter(),
  ]);
  if (!account) notFound();

  const links = staffLinks(ctx.capabilities);
  // El chat más reciente de la persona, si quien mira puede abrirlo.
  const [chat] =
    (ctx.capabilities.get('cohort.manage')?.length ?? 0) > 0
      ? await conversationsOfPerson({
          institutionId: ctx.institution.id,
          personId: account.student.id,
        })
      : [];
  const enrollmentHref = links.enrollment({
    cohortId: account.cohort.id,
    id: account.enrollmentId,
  });
  const personHref = links.person(account.student.code);
  const chatHref = links.chat(chat?.id);

  // Los componentes de la ruta, para decir qué abre cada cuota (20/11). Nunca para un menor.
  const access =
    account.plan || account.student.isMinor
      ? null
      : await listModuleAccess({ institutionId: ctx.institution.id, enrollmentId }).catch(
          () => null
        );
  const stages = access?.applies
    ? access.modules.map((m) => ({ id: m.moduleId, name: m.name, position: m.position }))
    : [];

  // La lista de precios del programa (25/9), para que el plan salga de un precio y no de
  // un número escrito a mano. Solo hace falta si todavía no hay plan.
  const [prices, suggested] = account.plan
    ? [[], null]
    : await Promise.all([
        listProgramPrices({
          institutionId: ctx.institution.id,
          programId: account.cohort.programId,
        }),
        currentPriceFor({
          institutionId: ctx.institution.id,
          programId: account.cohort.programId,
          grade: account.entryGrade,
        }),
      ]);

  const cop = (v: number) =>
    format.number(v, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { day: 'numeric', month: 'short', year: 'numeric' });
  type Installment = (typeof account.installments)[number];
  type Payment = (typeof account.payments)[number];
  const activeAgreement = account.agreements.find((a) => a.status === 'ACTIVE') ?? null;

  return (
    <Page wide>
      <PageHeader
        overline={`${account.cohort.code} · ${account.cohort.name}`}
        title={account.student.name}
        description={
          account.plan
            ? `${t(`statuses.${account.status}`)} · ${account.plan.payerType === 'PARTNER' ? t('paidBy', { name: account.plan.partnerName ?? '' }) : t('payer', { name: account.plan.payerName ?? t('noPayer') })}`
            : t('statuses.NO_PLAN')
        }
        back={
          <Breadcrumbs
            link={Link}
            label={tb('label')}
            items={[
              { label: tb('home'), href: '/ingresar' },
              { label: t('crumb'), href: '/cartera' },
              { label: account.student.name },
            ]}
          />
        }
        action={
          // Los saltos de una cartera (7/12): a la matrícula, a la persona y a su chat, cada uno
          // solo si quien mira puede abrirlo.
          <div className="flex flex-wrap items-center gap-x-4">
            {enrollmentHref && (
              <Link href={enrollmentHref as Route} className={LINK}>
                {t('enrollmentLink')}
              </Link>
            )}
            {personHref && (
              <Link href={personHref as Route} className={LINK}>
                {t('personLink')}
              </Link>
            )}
            {chatHref && (
              <Link href={chatHref as Route} className={LINK}>
                {t('chatLink')}
              </Link>
            )}
          </div>
        }
      />

      {account.student.isMinor && <Alert severity="info">{t('minorNotice')}</Alert>}

      {!account.plan ? (
        <PageSection title={t('plan.title')} description={t('plan.hint')} card>
          <CreatePlan
            enrollmentId={account.enrollmentId}
            isMinor={account.student.isMinor}
            partners={options.partners}
            prices={prices}
            suggestedPriceId={suggested?.id ?? null}
            stages={stages}
          />
        </PageSection>
      ) : (
        <>
          <section aria-label={t('statsLabel')}>
            <StatGrid>
              <StatCard label={t('total')} value={account.plan.totalAmount} icon={Wallet} />
              <StatCard
                label={t('paid')}
                value={account.summary.paid}
                icon={CircleCheck}
                tone="success"
              />
              <StatCard
                label={t('overdue')}
                value={account.summary.overdue}
                icon={TriangleAlert}
                tone={account.summary.overdue > 0 ? 'warning' : 'info'}
              />
              <StatCard label={t('pending')} value={account.summary.pending} icon={CalendarClock} />
            </StatGrid>
            <p className="type-caption text-text-muted mt-3">
              {account.summary.next
                ? t('nextInstallment', {
                    position: account.summary.next.position,
                    amount: cop(account.summary.next.amount),
                    dueOn: account.summary.next.dueOn,
                  })
                : t('allPaid')}
              {' · '}
              <StatusBadge domain="account" status={account.status ?? 'CURRENT'} />
            </p>
          </section>

          <PageSection title={t('installments')} id="cuotas">
            <DataTable<Installment>
              caption={t('installmentsCaption')}
              rows={account.installments}
              rowKey={(i) => i.id}
              empty={<EmptyState title={t('noInstallments')} titleAs="p"></EmptyState>}
              columns={[
                {
                  key: 'position',
                  header: t('installment.position'),
                  narrow: true,
                  cell: (i) => `${i.position}${i.agreementId ? ' *' : ''}`,
                },
                {
                  key: 'dueOn',
                  header: t('installment.dueOn'),
                  cell: (i) =>
                    i.overdue ? <span className="text-status-error-base">{i.dueOn}</span> : i.dueOn,
                },
                {
                  key: 'amount',
                  header: t('installment.amount'),
                  numeric: true,
                  cell: (i) => cop(i.amount),
                },
                {
                  key: 'paid',
                  header: t('installment.paid'),
                  numeric: true,
                  cell: (i) => cop(i.paid),
                },
                ...(account.installments.some((i) => i.unlocks.length > 0 || i.service)
                  ? [
                      {
                        key: 'unlocks',
                        header: t('installment.unlocks'),
                        cell: (i: Installment) => i.service ?? (i.unlocks.join(', ') || '—'),
                      },
                    ]
                  : []),
                {
                  key: 'status',
                  header: t('status'),
                  narrow: true,
                  cell: (i) =>
                    i.overdue ? (
                      <Badge tone="danger">{t('installment.overdue')}</Badge>
                    ) : (
                      <StatusBadge domain="installment" status={i.status} />
                    ),
                },
                {
                  key: 'actions',
                  header: <span className="sr-only">{t('actions')}</span>,
                  headerLabel: t('actions'),
                  cell: (i) =>
                    i.status === 'OPEN' ? (
                      <EditInstallment
                        installment={{ id: i.id, amount: i.amount, dueOn: i.dueOn }}
                      />
                    ) : null,
                },
              ]}
            />
            {account.installments.some((i) => i.agreementId) && (
              <p className="type-caption text-text-muted mt-2">{t('agreementMark')}</p>
            )}
          </PageSection>

          <PageSection title={t('payment.title')} description={t('payment.hint')} id="pago" card>
            <RegisterPayment installments={account.installments} />
          </PageSection>

          <PageSection title={t('paymentsTitle')} id="pagos">
            <DataTable<Payment>
              caption={t('paymentsCaption')}
              rows={account.payments}
              rowKey={(p) => p.id}
              empty={
                <EmptyState title={t('noPayments')} titleAs="p">
                  {t('noPaymentsHint')}
                </EmptyState>
              }
              columns={[
                { key: 'paidAt', header: t('payment.paidAt'), cell: (p) => when(p.paidAt) },
                {
                  key: 'inst',
                  header: t('installment.position'),
                  narrow: true,
                  cell: (p) => p.installmentPosition,
                },
                {
                  key: 'amount',
                  header: t('payment.amount'),
                  numeric: true,
                  cell: (p) => cop(p.amount),
                },
                {
                  key: 'method',
                  header: t('payment.method'),
                  cell: (p) => (
                    <>
                      {t(`payment.methods.${p.method}`)}
                      {(p.reference || p.gatewayRef) && (
                        <span className="type-caption text-text-muted block">
                          {p.reference ?? p.gatewayRef}
                        </span>
                      )}
                    </>
                  ),
                },
                {
                  key: 'state',
                  header: t('status'),
                  cell: (p) =>
                    p.voidedAt ? (
                      <>
                        <Badge tone="neutral">{t('payment.voidedBadge')}</Badge>
                        <span className="type-caption text-text-muted block">{p.voidReason}</span>
                      </>
                    ) : p.confirmedAt ? (
                      <>
                        <Badge tone="success">{t('payment.confirmedBadge')}</Badge>
                        {p.confirmedByName && (
                          <span className="type-caption text-text-muted block">
                            {p.confirmedByName}
                          </span>
                        )}
                      </>
                    ) : (
                      <Badge tone="warning">{t('payment.unconfirmedBadge')}</Badge>
                    ),
                },
                {
                  key: 'actions',
                  header: <span className="sr-only">{t('actions')}</span>,
                  headerLabel: t('actions'),
                  cell: (p) => (!p.voidedAt ? <VoidPayment paymentId={p.id} /> : null),
                },
              ]}
            />
          </PageSection>

          <PageSection
            title={t('agreement.title')}
            description={t('agreement.sectionHint')}
            id="acuerdo"
            card
          >
            {account.agreements.length > 0 && (
              <ul className="divide-border-muted mb-4 divide-y">
                {account.agreements.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="type-body-emphasis m-0">
                        <Badge
                          tone={
                            a.status === 'ACTIVE'
                              ? 'warning'
                              : a.status === 'FULFILLED'
                                ? 'success'
                                : 'neutral'
                          }
                        >
                          {t(`agreement.statuses.${a.status}`)}
                        </Badge>{' '}
                        {t('agreement.signedOn', {
                          date: when(a.signedAt),
                          name: a.signerName ?? t('noPayer'),
                        })}
                      </p>
                      <p className="type-caption text-text-muted m-0">
                        {t('agreement.installmentsCount', { count: a.installmentIds.length })}
                        {a.notes ? ` · ${a.notes}` : ''}
                      </p>
                    </div>
                    {a.status === 'ACTIVE' && <CancelAgreement agreementId={a.id} />}
                  </li>
                ))}
              </ul>
            )}
            <SignAgreement
              enrollmentId={account.enrollmentId}
              hasActive={activeAgreement !== null}
            />
          </PageSection>
        </>
      )}
    </Page>
  );
}
