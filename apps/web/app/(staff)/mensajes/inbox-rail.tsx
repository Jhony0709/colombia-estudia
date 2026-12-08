/**
 * La cola al lado de un chat (6/12): los chats de la misma sección de la bandeja, para pasar de
 * uno a otro sin volver a `/mensajes`. En «Esperando» la hora es desde cuándo espera.
 */

import type { Route } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import type {
  ConversationRow,
  ConversationView,
} from '@/features/messaging/server/conversations.service';
import { cn } from '@/lib/utils';
import { QUEUE_HREF } from './status';

export async function InboxRail({
  view,
  rows,
  waiting,
  activeId,
  now,
}: {
  view: ConversationView;
  rows: ConversationRow[];
  /** Cuántos esperan asesor: se avisa desde las otras secciones. */
  waiting: number;
  activeId: string;
  now: Date;
}) {
  const [t, format] = await Promise.all([getTranslations('messaging'), getFormatter()]);
  return (
    <nav
      aria-label={t('rail.label', { view: t(`tabs.${view}`) })}
      className="bg-surface-base border-border-muted rounded-card elevation-resting space-y-1 border p-2"
    >
      <div className="flex items-baseline justify-between gap-3 px-3 pt-2">
        <h2 className="type-body-emphasis text-text m-0">{t(`tabs.${view}`)}</h2>
        <Link
          href={QUEUE_HREF[view] as Route}
          className="type-caption text-text-link underline underline-offset-4"
        >
          {t('rail.all')}
        </Link>
      </div>
      {view !== 'waiting' && waiting > 0 && (
        <Link
          href={QUEUE_HREF.waiting as Route}
          className="type-caption text-text-link min-h-touch flex items-center px-3 underline underline-offset-4"
        >
          {t('rail.waiting', { count: waiting })}
        </Link>
      )}
      <ol className="m-0 list-none space-y-1 p-0">
        {rows.map((row) => {
          const since = row.waitingSince ?? row.lastMessageAt;
          return (
            <li key={row.id}>
              <Link
                href={`/mensajes/${row.id}` as Route}
                aria-current={row.id === activeId ? 'page' : undefined}
                className={cn(
                  'rounded-control block space-y-0.5 px-3 py-2',
                  row.id === activeId ? 'bg-status-info-muted' : 'hover:bg-surface-sunken'
                )}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="type-body-emphasis text-text truncate">
                    {row.contactName ?? `+${row.contact}`}
                  </span>
                  <time
                    className="type-caption text-text-muted shrink-0"
                    dateTime={since}
                    title={format.dateTime(new Date(since), {
                      dateStyle: 'long',
                      timeStyle: 'short',
                    })}
                  >
                    {format.relativeTime(new Date(since), { now, style: 'narrow' })}
                  </time>
                </span>
                {row.lastMessage && (
                  <span className="type-caption text-text-muted line-clamp-1">
                    {!row.lastMessage.inbound && <>{t('fromYou')} </>}
                    {row.lastMessage.body}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
