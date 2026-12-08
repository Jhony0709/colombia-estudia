/**
 * `/cartera`: quién está al día, sin abrir Excel.
 * SSOT: routes.md (§Operaciones), plan/09 §6, acceso-y-cartera.md §4.
 *
 * El estado de cada fila es el derivado (`deriveAccountStatus` con `now`): esta pantalla no
 * guarda nada. Filtros en la URL (cohorte, aliado, estado, búsqueda) para que un enlace
 * «los vencidos de COC-2026-2» se pueda mandar por WhatsApp.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations, getFormatter } from 'next-intl/server';
import { getRequestContext } from '@/lib/authz/request-context';
import { requireCapability } from '@/lib/authz/with-capability';
import {
  listBilling,
  ACCOUNT_STATUSES,
  type BillingRow,
} from '@/features/billing/server/billing.service';
import { parseBillingFilters } from '@/features/billing/server/filters';
import { listCohortFormOptions, listCohorts } from '@/features/cohorts/server/cohorts.service';
import { Page, PageHeader } from '@/components/templates/page';
import { Breadcrumbs } from '@fluxus-ui/ui/markup';
import { DataTable } from '@/components/molecules/data-table';
import { EmptyState } from '@fluxus-ui/ui/markup';
import { SupportLine } from '@/components/atoms/support-line';
import { FilterChips, type FilterChip } from '@/components/molecules/filter-chips';
import { QuickFilters } from '@/components/molecules/quick-filters';
import { FormField, FormInput, FormSelect } from '@/components/atoms/form-field';
import { Button } from '@/components/atoms/button';
import { StatusBadge } from '@/components/molecules/status-badge/StatusBadge';
import { progressByEnrollment } from '@/features/cohorts/server/progress.service';
import { ProgressSummary } from '../personas/progress-summary';
import { EntityLink } from '@/components/molecules/entity-link';
import { staffLinks } from '@/lib/nav/staff-links';

export const metadata: Metadata = { title: 'Cartera' };

function hrefFor(f: {
  cohortId?: string | null;
  partnerId?: string | null;
  status?: string | null;
  q?: string;
}): string {
  const s = new URLSearchParams();
  if (f.q) s.set('q', f.q);
  if (f.cohortId) s.set('cohorte', f.cohortId);
  if (f.partnerId) s.set('aliado', f.partnerId);
  if (f.status) s.set('estado', f.status);
  const qs = s.toString();
  return `/cartera${qs ? `?${qs}` : ''}`;
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireCapability('billing.manage');
  const ctx = await getRequestContext();
  const links = staffLinks(ctx.capabilities);
  const sp = await searchParams;
  const flat = Object.fromEntries(
    Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])
  );
  const filters = parseBillingFilters(flat);
  const institutionId = ctx.institution.id;

  const [rows, all, options, cohorts, t, tb, format] = await Promise.all([
    listBilling({ institutionId, filters }),
    listBilling({
      institutionId,
      filters: { cohortId: null, partnerId: null, status: null, q: '' },
    }),
    listCohortFormOptions(institutionId),
    listCohorts({ institutionId, status: null, programId: null, q: '' }),
    getTranslations('billing'),
    getTranslations('crumbs'),
    getFormatter(),
  ]);
  // Cómo va estudiando cada uno (7/12): la mora pesa distinto si va al día o en riesgo.
  const rowProgress =
    rows.length > 0 && (ctx.capabilities.get('progress.read.cohort')?.length ?? 0) > 0
      ? await progressByEnrollment({
          institutionId,
          enrollmentIds: rows.map((r) => r.enrollmentId),
        })
      : null;

  const cop = (v: number) =>
    format.number(v, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  // `dueOn` es un día (`YYYY-MM-DD`): en UTC, o Bogotá lo pinta un día antes.
  const dayOf = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00Z`), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  const count = (s: string) => all.filter((r) => r.status === s).length;
  const noPlan = all.filter((r) => r.status === null).length;
  const overdueTotal = all.reduce((s, r) => s + r.overdue, 0);

  const chips: FilterChip[] = [];
  if (filters.q)
    chips.push({
      key: 'q',
      label: t('chipSearch', { q: filters.q }),
      removeHref: hrefFor({ ...filters, q: '' }),
    });
  if (filters.cohortId)
    chips.push({
      key: 'cohorte',
      label: cohorts.find((c) => c.id === filters.cohortId)?.code ?? filters.cohortId,
      removeHref: hrefFor({ ...filters, cohortId: null }),
    });
  if (filters.partnerId)
    chips.push({
      key: 'aliado',
      label: options.partners.find((p) => p.id === filters.partnerId)?.name ?? filters.partnerId,
      removeHref: hrefFor({ ...filters, partnerId: null }),
    });
  if (filters.status)
    chips.push({
      key: 'estado',
      label: t(`statuses.${filters.status}`),
      removeHref: hrefFor({ ...filters, status: null }),
    });

  const exportHref = `/api/billing/export${hrefFor(filters).replace('/cartera', '')}`;

  return (
    <Page wide>
      <PageHeader
        overline={t('overline')}
        title={t('title')}
        description={t('description')}
        back={
          <Breadcrumbs
            link={Link}
            label={tb('label')}
            items={[{ label: tb('home'), href: '/ingresar' }, { label: t('crumb') }]}
          />
        }
        action={
          <a
            href={exportHref}
            className="text-text-link min-h-touch inline-flex items-center underline underline-offset-4"
            download
          >
            {t('exportCsv')}
          </a>
        }
      />

      {/* Filtros rápidos con su cuenta (7/12): eran cuatro tarjetas que filtraban lo mismo. */}
      <section aria-label={t('statsLabel')} className="space-y-2">
        <QuickFilters
          label={t('quickFilters')}
          items={(
            [
              ['/cartera', t('quickAll'), all.length],
              [hrefFor({ status: 'CURRENT' }), t('statuses.CURRENT'), count('CURRENT')],
              [hrefFor({ status: 'OVERDUE' }), t('statuses.OVERDUE'), count('OVERDUE')],
              [
                hrefFor({ status: 'IN_AGREEMENT' }),
                t('statuses.IN_AGREEMENT'),
                count('IN_AGREEMENT'),
              ],
              [hrefFor({ status: 'NO_PLAN' }), t('statuses.NO_PLAN'), noPlan],
            ] as const
          ).map(([href, label, n]) => ({
            href,
            label,
            count: n,
            current: hrefFor(filters) === href,
          }))}
        />
        <p className="type-caption text-text-muted m-0">
          {t('overdueTotal', { amount: cop(overdueTotal) })}
        </p>
      </section>

      <form
        method="get"
        role="search"
        className="bg-surface-base border-border-muted rounded-card elevation-resting space-y-4 border p-5"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <FormField label={t('search')} name="q" hint={t('searchHint')} hintPlacement="icon">
              <FormInput name="q" type="search" defaultValue={filters.q} />
            </FormField>
          </div>
          <div className="w-48">
            <FormField label={t('cohort')} name="cohorte">
              <FormSelect name="cohorte" defaultValue={filters.cohortId ?? ''}>
                <option value="">{t('anyCohort')}</option>
                {cohorts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </FormSelect>
            </FormField>
          </div>
          <div className="w-48">
            <FormField label={t('partner')} name="aliado">
              <FormSelect name="aliado" defaultValue={filters.partnerId ?? ''}>
                <option value="">{t('anyPartner')}</option>
                {options.partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </FormSelect>
            </FormField>
          </div>
          <div className="w-44">
            <FormField label={t('status')} name="estado">
              <FormSelect name="estado" defaultValue={filters.status ?? ''}>
                <option value="">{t('anyStatus')}</option>
                {ACCOUNT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`statuses.${s}`)}
                  </option>
                ))}
                <option value="NO_PLAN">{t('statuses.NO_PLAN')}</option>
              </FormSelect>
            </FormField>
          </div>
          <Button type="submit" variant="secondary">
            {t('filter')}
          </Button>
        </div>
        <FilterChips
          chips={chips}
          clearHref="/cartera"
          clearLabel={t('clearFilters')}
          removeLabel={(label) => t('removeFilter', { label })}
        />
      </form>

      <p className="type-caption text-text-muted m-0" role="status">
        {t('resultCount', { count: rows.length })}
      </p>

      <DataTable<BillingRow>
        caption={t('tableCaption')}
        compactRows
        rows={rows}
        rowKey={(r) => r.enrollmentId}
        empty={
          <EmptyState title={t('empty')} titleAs="p">
            {t('emptyHint')}
            <SupportLine email={ctx.institution.supportEmail} />
          </EmptyState>
        }
        columns={[
          {
            key: 'name',
            header: t('student'),
            cell: (r) => (
              <>
                <Link
                  href={`/cartera/${r.enrollmentId}`}
                  className="text-text-link underline underline-offset-4"
                >
                  {r.name}
                </Link>
                <span className="type-caption text-text-muted block">
                  <EntityLink href={links.cohort(r.cohortId)}>{r.cohortCode}</EntityLink>
                  {r.partnerName ? ` · ${r.partnerName}` : ''}
                </span>
              </>
            ),
          },
          {
            key: 'status',
            header: t('status'),
            narrow: true,
            cell: (r) => <StatusBadge domain="account" status={r.status ?? 'NO_PLAN'} />,
          },
          {
            key: 'paid',
            hideBelow: 'md',
            header: t('paidOfTotal'),
            numeric: true,
            cell: (r) => (r.status ? `${cop(r.paid)} / ${cop(r.total)}` : '—'),
          },
          {
            key: 'overdue',
            header: t('overdue'),
            numeric: true,
            cell: (r) =>
              r.overdue > 0 ? (
                <span className="text-status-error-base">{cop(r.overdue)}</span>
              ) : (
                '—'
              ),
          },
          {
            key: 'next',
            hideBelow: 'lg',
            header: t('next'),
            cell: (r) =>
              r.nextDueOn
                ? t('nextValue', { date: dayOf(r.nextDueOn), amount: cop(r.nextAmount ?? 0) })
                : '—',
          },
          ...(rowProgress
            ? [
                {
                  key: 'progress',
                  hideBelow: 'lg' as const,
                  header: t('progress'),
                  cell: (r: BillingRow) => {
                    const p = rowProgress.get(r.enrollmentId);
                    return p ? <ProgressSummary progress={p} compact={{ name: r.name }} /> : '—';
                  },
                },
              ]
            : []),
        ]}
      />
    </Page>
  );
}
