/**
 * `/seguimiento` (14/12, Cristian): quien tiene la matrícula activa y lleva 3 días o más sin
 * estudiar, una tarjeta por persona en su tramo, con «Correo» y «WhatsApp» para escribirle.
 * SSOT: reference/01-routing/routes.md; reglas en `features/people/server/inactivity.service.ts`.
 */

import type { Metadata } from 'next';
import type { Route } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { HeartHandshake } from '@/components/atoms/icon';
import { requireCapability } from '@/lib/authz/with-capability';
import { getRequestContext } from '@/lib/authz/request-context';
import { Page, PageHeader, PageSection } from '@/components/templates/page';
import { Badge, Breadcrumbs, EmptyState } from '@fluxus-ui/ui/markup';
import { EntityLink } from '@/components/molecules/entity-link';
import { staffLinks } from '@/lib/nav/staff-links';
import {
  INACTIVE_AFTER_DAYS,
  listInactiveStudents,
  type InactiveStudent,
} from '@/features/people/server/inactivity.service';
import { FollowUpActions } from './follow-up-actions';

export const metadata: Metadata = { title: 'Seguimiento' };

const BUCKETS = [
  { key: 'recent', from: INACTIVE_AFTER_DAYS, to: 6, tone: 'info' },
  { key: 'week', from: 7, to: 13, tone: 'warning' },
  { key: 'long', from: 14, to: Infinity, tone: 'danger' },
] as const;

export default async function FollowUpPage() {
  await requireCapability('cohort.manage');
  const ctx = await getRequestContext();
  const [list, t, tc, format] = await Promise.all([
    listInactiveStudents({ institutionId: ctx.institution.id }),
    getTranslations('followUp'),
    getTranslations('crumbs'),
    getFormatter(),
  ]);
  const links = staffLinks(ctx.capabilities);
  const day = (iso: string) => format.dateTime(new Date(iso), { day: 'numeric', month: 'short' });

  const card = (row: InactiveStudent, tone: (typeof BUCKETS)[number]['tone']) => {
    const href = links.person(row.personCode);
    return (
      <li
        key={row.personId}
        className="bg-surface-base border-border-muted rounded-card elevation-resting flex flex-col gap-3 border p-4"
      >
        <div className="min-w-0 space-y-1">
          {href ? (
            <EntityLink href={href as Route} className="type-body-emphasis">
              {row.name}
            </EntityLink>
          ) : (
            <p className="type-body-emphasis text-text m-0">{row.name}</p>
          )}
          {row.programs.map((program) => (
            <p key={program.cohortCode} className="type-caption text-text-muted m-0">
              {program.programName} · {program.cohortCode}
            </p>
          ))}
          <p className="m-0 flex flex-wrap items-center gap-2">
            <Badge tone={tone}>{t('days', { days: row.days })}</Badge>
            {row.isMinor && <Badge tone="neutral">{t('minor')}</Badge>}
          </p>
          <p className="type-caption text-text-muted m-0">
            {row.lastActivityAt ? t('lastActivity', { date: day(row.lastActivityAt) }) : t('never')}
          </p>
          {row.lastContact && (
            <p className="type-caption text-text-muted m-0">
              {t('contacted', {
                channel: t(`channel.${row.lastContact.channel}`),
                date: day(row.lastContact.at),
              })}
            </p>
          )}
        </div>
        <FollowUpActions
          enrollmentId={row.enrollmentId}
          name={row.name}
          email={list.mail ? (row.hasEmail ? 'ok' : 'missing') : 'off'}
          whatsapp={list.whatsapp ? (row.hasWhatsapp ? 'ok' : 'missing') : 'off'}
        />
      </li>
    );
  };

  return (
    <Page wide>
      <PageHeader
        back={
          <Breadcrumbs
            link={Link}
            label={tc('label')}
            items={[{ label: tc('home'), href: '/inicio' }, { label: t('title') }]}
          />
        }
        title={t('title')}
        description={t('description', { days: INACTIVE_AFTER_DAYS })}
      />
      {list.rows.length === 0 ? (
        <EmptyState icon={<HeartHandshake />} title={t('empty')} titleAs="p">
          {t('emptyHint')}
        </EmptyState>
      ) : (
        <div className="space-y-8">
          {BUCKETS.map((bucket) => {
            const rows = list.rows.filter((r) => r.days >= bucket.from && r.days <= bucket.to);
            if (rows.length === 0) return null;
            return (
              <PageSection
                key={bucket.key}
                id={`tramo-${bucket.key}`}
                title={t(`bucket.${bucket.key}`)}
                description={t('count', { count: rows.length })}
              >
                <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
                  {rows.map((row) => card(row, bucket.tone))}
                </ul>
              </PageSection>
            );
          })}
          {list.total > list.rows.length && (
            <p className="type-caption text-text-muted m-0">
              {t('more', { count: list.rows.length })}
            </p>
          )}
        </div>
      )}
    </Page>
  );
}
