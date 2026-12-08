/**
 * `/mensajes` — la bandeja de chats (5/11). SSOT: reference/01-routing/routes.md.
 *
 * Por estado: los que esperan asesor primero (el que más lleva esperando arriba), los míos, los
 * que están en curso, los que atiende el bot y los cerrados. Cada fila lleva al hilo.
 */

import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { MessageCircle } from '@/components/atoms/icon';
import { requireCapability } from '@/lib/authz/with-capability';
import { getRequestContext } from '@/lib/authz/request-context';
import {
  conversationsPulse,
  countWaitingConversations,
  listConversations,
  type ConversationView,
} from '@/features/messaging/server/conversations.service';
import { Page, PageHeader } from '@/components/templates/page';
import { Breadcrumbs } from '@fluxus-ui/ui/markup';
import { SectionNav } from '@/components/molecules/section-nav';
import { DataTable } from '@/components/molecules/data-table';
import { CardList } from '@/components/molecules/card-list';
import { EmptyState } from '@fluxus-ui/ui/markup';
import { Badge } from '@fluxus-ui/ui/markup';
import { AutoRefresh } from './auto-refresh';
import { STATUS_VARIANT } from './status';
import { EntityLink } from '@/components/molecules/entity-link';
import { staffLinks } from '@/lib/nav/staff-links';

export const metadata: Metadata = { title: 'Mensajes' };

const SECTIONS: Record<string, ConversationView> = {
  mios: 'mine',
  'en-curso': 'open',
  bot: 'bot',
  cerrados: 'closed',
};

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ seccion?: string | string[] }>;
}) {
  await requireCapability('cohort.manage');
  const ctx = await getRequestContext();
  if (!ctx.person) return null;
  const institutionId = ctx.institution.id;
  const { seccion } = await searchParams;
  const view: ConversationView = (typeof seccion === 'string' && SECTIONS[seccion]) || 'waiting';
  const now = new Date();

  // La huella antes que los datos: lo que cambie entre medias dispara otro refresco.
  const stamp = await conversationsPulse({ institutionId });
  const [rows, waiting, t, format] = await Promise.all([
    listConversations({ institutionId, personId: ctx.person.id, view }),
    countWaitingConversations(institutionId),
    getTranslations('messaging'),
    getFormatter(),
  ]);
  const tCrumbs = await getTranslations('crumbs');
  const links = staffLinks(ctx.capabilities);

  const tabs: Array<{ view: ConversationView; href: Route }> = [
    { view: 'waiting', href: '/mensajes' as Route },
    { view: 'mine', href: '/mensajes?seccion=mios' as Route },
    { view: 'open', href: '/mensajes?seccion=en-curso' as Route },
    { view: 'bot', href: '/mensajes?seccion=bot' as Route },
    { view: 'closed', href: '/mensajes?seccion=cerrados' as Route },
  ];

  type Row = (typeof rows)[number];
  const chatLink = (row: Row) => (
    <Link
      href={`/mensajes/${row.id}` as Route}
      className="text-text-link type-body-emphasis min-h-touch inline-flex items-center underline underline-offset-4"
    >
      {row.contactName ?? `+${row.contact}`}
    </Link>
  );
  const contactLine = (row: Row) => (
    <>
      +{row.contact}
      {row.personName && (
        <>
          {' · '}
          <EntityLink href={links.person(row.personCode)}>
            {t('student', { name: row.personName })}
          </EntityLink>
        </>
      )}
    </>
  );
  const lastLine = (row: Row) =>
    row.lastMessage ? (
      <span className="type-caption text-text-muted line-clamp-2 max-w-prose">
        {!row.lastMessage.inbound && <>{t('fromYou')} </>}
        {row.lastMessage.body}
      </span>
    ) : null;
  const status = (row: Row) => (
    <Badge tone={row.unattended ? 'warning' : STATUS_VARIANT[row.status]}>
      {row.unattended ? t('status.UNATTENDED') : t(`status.${row.status}`)}
    </Badge>
  );
  const ago = (row: Row, className?: string) => (
    <time
      className={className}
      dateTime={row.lastMessageAt}
      title={format.dateTime(new Date(row.lastMessageAt), {
        dateStyle: 'long',
        timeStyle: 'short',
      })}
    >
      {format.relativeTime(new Date(row.lastMessageAt), now)}
    </time>
  );
  // En el teléfono, cada chat es una tarjeta: quién, en qué estado y desde cuándo, y lo último.
  const card = (row: Row) => (
    <>
      <div className="flex items-start justify-between gap-3">
        {chatLink(row)}
        <span className="min-h-touch inline-flex shrink-0 items-center">{status(row)}</span>
      </div>
      <p className="type-caption text-text-muted m-0">
        {contactLine(row)}
        {' · '}
        {ago(row)}
      </p>
      {lastLine(row)}
    </>
  );
  const caption = t('caption', { view: t(`tabs.${view}`) });
  const empty = (
    <EmptyState icon={<MessageCircle />} title={t('empty')} titleAs="p">
      {t('emptyHint')}
    </EmptyState>
  );

  return (
    <Page wide>
      <AutoRefresh stamp={stamp} />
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
        rowsOnPhone
        label={t('tabs.label')}
        items={tabs.map((tab) => ({
          href: tab.href,
          label: t(`tabs.${tab.view}`),
          ...(tab.view === 'waiting' ? { count: waiting } : {}),
        }))}
      />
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
                  key: 'contact',
                  header: t('columns.contact'),
                  cell: (row) => (
                    <>
                      {chatLink(row)}
                      <span className="type-caption text-text-muted block">{contactLine(row)}</span>
                    </>
                  ),
                },
                {
                  key: 'last',
                  header: t('columns.last'),
                  cell: lastLine,
                  hideBelow: 'md',
                },
                {
                  key: 'status',
                  header: t('columns.status'),
                  cell: (row) => (
                    <>
                      {status(row)}
                      {/* Sin la columna «Último movimiento» (tabla estrecha, en una tableta), va aquí. */}
                      {ago(
                        row,
                        'type-caption text-text-muted mt-1 block [@container_fx-table_(min-width:32rem)]:hidden'
                      )}
                    </>
                  ),
                },
                {
                  key: 'assignee',
                  header: t('columns.assignee'),
                  cell: (row) => (
                    <span className="type-caption text-text-muted">
                      {row.assignedToName ? (
                        <EntityLink href={links.person(row.assignedToCode)}>
                          {row.assignedToName}
                        </EntityLink>
                      ) : (
                        t('nobody')
                      )}
                    </span>
                  ),
                  hideBelow: 'lg',
                },
                {
                  key: 'when',
                  header: t('columns.when'),
                  cell: (row) => ago(row, 'type-caption text-text-muted'),
                  hideBelow: 'md',
                },
              ]}
            />
          </div>
        </>
      )}
    </Page>
  );
}
