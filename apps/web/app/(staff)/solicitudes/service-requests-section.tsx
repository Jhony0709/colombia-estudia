/**
 * La sección «Trámites» de `/solicitudes` (14/12): certificados de estudios y grados con su código,
 * en qué van y qué hacer. Los pagados primero esperan la entrega; los que esperan el pago se
 * cancelan solos a los 15 días.
 */
import type { Route } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Inbox } from '@/components/atoms/icon';
import { Badge, EmptyState } from '@fluxus-ui/ui/markup';
import { DataTable } from '@/components/molecules/data-table';
import { CardList } from '@/components/molecules/card-list';
import { EntityLink } from '@/components/molecules/entity-link';
import type { StaffServiceRow } from '@/features/requests/server/service-requests.service';
import { ServiceRequestActions } from './service-request-actions';

export async function ServiceRequestsSection({
  rows,
  closed,
  personHref,
  canCharge,
  now,
}: {
  rows: StaffServiceRow[];
  closed: boolean;
  personHref: (code: string) => string | null;
  /** `billing.manage`: ve la cartera y registra pagos. */
  canCharge: boolean;
  now: Date;
}) {
  const [t, format] = await Promise.all([getTranslations('requests.procedures'), getFormatter()]);
  const cop = (n: number) =>
    format.number(n, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const day = (iso: string) => format.dateTime(new Date(iso), { day: 'numeric', month: 'short' });
  // Los pagados primero: son los que esperan al equipo.
  const ordered = closed
    ? rows
    : [...rows.filter((r) => r.status === 'PAID'), ...rows.filter((r) => r.status !== 'PAID')];

  if (ordered.length === 0) {
    return (
      <EmptyState icon={<Inbox />} title={closed ? t('emptyClosed') : t('empty')} titleAs="p">
        {closed ? undefined : t('emptyHint')}
      </EmptyState>
    );
  }

  const person = (row: StaffServiceRow) => {
    const href = personHref(row.person.code);
    return href ? (
      <EntityLink href={href as Route} className="type-body-emphasis">
        {row.person.name}
      </EntityLink>
    ) : (
      <span className="type-body-emphasis">{row.person.name}</span>
    );
  };
  const what = (row: StaffServiceRow) => (
    <>
      <span className="type-body-emphasis text-text block">
        {t(`kind.${row.kind}`)} · <span className="font-mono">{row.code}</span>
      </span>
      <span className="type-caption text-text-muted block">
        {cop(row.amount)} · {t('requestedOn', { date: day(row.createdAt) })}
      </span>
      {(row.details.documentPlace || row.details.reason) && (
        <span className="type-caption text-text-muted block">
          {[row.details.documentPlace, row.details.reason].filter(Boolean).join(' · ')}
        </span>
      )}
    </>
  );
  const state = (row: StaffServiceRow) => (
    <>
      <Badge
        tone={
          row.status === 'PAID'
            ? 'warning'
            : row.status === 'DELIVERED'
              ? 'success'
              : row.status === 'CANCELLED'
                ? 'neutral'
                : 'info'
        }
      >
        {t(`status.${row.status}`)}
      </Badge>
      <span className="type-caption text-text-muted mt-1 block">
        {row.status === 'AWAITING_PAYMENT'
          ? row.payable
            ? row.expiresAt
              ? t('expires', {
                  date: day(row.expiresAt),
                  days: Math.max(
                    0,
                    Math.ceil((new Date(row.expiresAt).getTime() - now.getTime()) / 86_400_000)
                  ),
                })
              : null
            : t('managed')
          : row.status === 'CANCELLED'
            ? row.cancelReason
            : row.status === 'DELIVERED' && row.deliveredAt
              ? t('deliveredOn', { date: day(row.deliveredAt) })
              : null}
      </span>
      {canCharge && row.payable && (
        <EntityLink
          href={`/cartera/${row.enrollmentId}` as Route}
          className="type-caption mt-1 block"
        >
          {t('account')}
        </EntityLink>
      )}
    </>
  );
  const actions = (row: StaffServiceRow) =>
    row.status === 'AWAITING_PAYMENT' || row.status === 'PAID' ? (
      <ServiceRequestActions
        requestId={row.id}
        code={row.code}
        status={row.status}
        payable={row.payable}
        canMarkPaid={canCharge}
      />
    ) : null;

  const caption = closed ? t('captionClosed') : t('caption');
  return (
    <>
      <CardList
        label={caption}
        rows={ordered}
        rowKey={(row) => row.id}
        card={(row) => (
          <>
            {person(row)}
            {what(row)}
            {state(row)}
            {actions(row)}
          </>
        )}
      />
      <div className="hidden sm:block">
        <DataTable
          caption={caption}
          rows={ordered}
          rowKey={(row) => row.id}
          align="top"
          empty={null}
          columns={[
            { key: 'person', header: t('columns.person'), cell: person },
            { key: 'what', header: t('columns.what'), cell: what },
            { key: 'state', header: t('columns.state'), cell: state },
            ...(closed ? [] : [{ key: 'actions', header: t('columns.actions'), cell: actions }]),
          ]}
        />
      </div>
    </>
  );
}
