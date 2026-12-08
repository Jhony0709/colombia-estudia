/**
 * El calendario del estudiante: fechas de la cohorte, vencimientos y sesiones en vivo.
 * SSOT: routes.md:36, plan/08 §5.
 *
 * Una lista por fecha, lo próximo primero y lo pasado plegado: en un celular se lee; una
 * cuadrícula de mes con tres eventos no dice nada. «Unirse» se activa desde 15 minutos
 * antes (lo decide el servidor, `joinable`), y antes de eso el enlace no es un enlace.
 *
 * E5 (23/9, docs/ux/decision-estudiante-2309.md §5): agenda **accionable** en tres tramos,
 * «Hoy» / «Próximos 7 días» / «Después», con la distancia en cada fila («mañana», «en 3
 * días») y la acción a la derecha (Unirse, Abrir el examen). El fin de acceso sale **una
 * sola vez**, arriba, con la distancia («faltan 84 días»), no como una fila más entre los
 * plazos. Los días se cuentan en Bogotá; las fechas sin hora (`@db.Date`) en UTC.
 *
 * 8/10 (Jhonny: «mejora la UI/UX de /aprender/calendario»): arriba **lo próximo** —la sesión o
 * el plazo que viene, con su acción—; cada fila dice de qué programa es (antes, el código de la
 * cohorte); el cuestionario ya hecho sale «Hecho» y sin botón; vacío con salida al catálogo.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations, getFormatter } from 'next-intl/server';
import {
  CalendarDays,
  ChevronDown,
  CircleCheck,
  Video,
  ClipboardCheck,
  Flag,
} from '@/components/atoms/icon';
import { getRequestContext } from '@/lib/authz/request-context';
import { getCalendarForStudent } from '@/features/learn/server/calendar.service';
import type { CalendarItem } from '@/features/cohorts/server/live-sessions.service';
import { Page, PageHeader, PageSection } from '@/components/templates/page';
import { EmptyState } from '@fluxus-ui/ui/markup';
import { cn } from '@/lib/utils';
import { Button } from '@/components/atoms/button';
import { Badge } from '@fluxus-ui/ui/markup';

export const metadata: Metadata = { title: 'Calendario' };

const ICON = {
  COHORT_START: Flag,
  COHORT_END: Flag,
  ACCESS_UNTIL: CalendarDays,
  ASSESSMENT_DUE: ClipboardCheck,
  LIVE_SESSION: Video,
} as const;

const TIME_ZONE = 'America/Bogota';
const DAY_MS = 86_400_000;

/** Inicio/fin de cohorte y fin de acceso son `@db.Date` (medianoche UTC), no instantes. */
const isDateOnly = (item: CalendarItem) =>
  item.kind !== 'LIVE_SESSION' && item.kind !== 'ASSESSMENT_DUE';

/** Clave de día («2026-09-23») en Bogotá para los instantes y en UTC para las fechas solas. */
const dayKey = (date: Date, dateOnly: boolean) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: dateOnly ? 'UTC' : TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

const dayNumber = (key: string) =>
  Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) / DAY_MS;

type Bucket = 'today' | 'week' | 'later';

export default async function CalendarPage() {
  const ctx = await getRequestContext();
  const t = await getTranslations('learn');
  const tc = await getTranslations('learn.calendar');
  const format = await getFormatter();

  if (!ctx.person) {
    return (
      <Page>
        <PageHeader title={tc('title')} />
        <EmptyState title={t('noSession')} titleAs="p">
          {t('noSessionHint')}
        </EmptyState>
      </Page>
    );
  }

  // Todas las cohortes activas (21/9), no solo la más reciente.
  const items = await getCalendarForStudent({
    institutionId: ctx.institution.id,
    personId: ctx.person.id,
  });

  const now = Date.now();
  const today = dayNumber(dayKey(new Date(now), false));
  /** Días de calendario hasta el ítem: 0 hoy, 1 mañana, negativo si ya pasó. */
  const daysUntil = (item: CalendarItem) =>
    dayNumber(dayKey(new Date(item.at), isDateOnly(item))) - today;

  const live = items.filter((i) => new Date(i.endsAt ?? i.at).getTime() >= now);
  const past = items.filter((i) => new Date(i.endsAt ?? i.at).getTime() < now).reverse();
  // El fin de acceso se dice una vez, arriba, y no compite con los plazos.
  const access = live.filter((i) => i.kind === 'ACCESS_UNTIL');
  const upcoming = live.filter((i) => i.kind !== 'ACCESS_UNTIL');
  const buckets: Record<Bucket, CalendarItem[]> = { today: [], week: [], later: [] };
  for (const item of upcoming) {
    const days = daysUntil(item);
    buckets[days <= 0 ? 'today' : days <= 7 ? 'week' : 'later'].push(item);
  }

  // Lo próximo (8/10): lo primero que pide algo —una sesión o un plazo sin hacer—; si no hay,
  // la primera fecha que viene.
  const next =
    upcoming.find((i) => i.kind === 'LIVE_SESSION' || (i.kind === 'ASSESSMENT_DUE' && !i.done)) ??
    null;

  const when = (item: CalendarItem) => {
    const start = new Date(item.at);
    const dateOnly = item.kind !== 'LIVE_SESSION' && item.kind !== 'ASSESSMENT_DUE';
    // Una fecha sin hora (inicio/fin de cohorte, fin de acceso: `@db.Date`, medianoche UTC)
    // se pinta en UTC: en Bogotá, «2026-10-01» salía como «30 de septiembre» (visto con
    // Estudiante Uno, 23/9). Las sesiones y los plazos sí son instantes y van en hora local.
    const date = format.dateTime(start, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(dateOnly ? { timeZone: 'UTC' } : {}),
    });
    if (dateOnly) return date;
    const time = format.dateTime(start, { hour: 'numeric', minute: '2-digit' });
    const end = item.endsAt
      ? ` – ${format.dateTime(new Date(item.endsAt), { hour: 'numeric', minute: '2-digit' })}`
      : '';
    return `${date}, ${time}${end}`;
  };

  /** «hoy», «mañana», «en 3 días»: la distancia que uno calcula de cabeza, ya calculada. */
  const distance = (item: CalendarItem, showPast = false) => {
    const days = daysUntil(item);
    if (days < 0) return showPast ? tc('distancePast', { days: -days }) : null;
    return tc('distance', { days });
  };

  /** La acción de la fila: una y con nombre propio. Sin acción, nada (no un «Ver» de relleno). */
  const Action = ({ item }: { item: CalendarItem }) => {
    if (item.kind === 'LIVE_SESSION') {
      // Una sesión que ya terminó no promete un enlace «15 minutos antes».
      if (new Date(item.endsAt ?? item.at).getTime() < now) return null;
      return item.joinable && item.href ? (
        <Button asChild>
          <a href={item.href} target="_blank" rel="noopener noreferrer">
            {tc('join')}
          </a>
        </Button>
      ) : (
        <span className="type-caption text-text-muted">{tc('joinLater')}</span>
      );
    }
    if (item.kind === 'ASSESSMENT_DUE' && item.done) {
      return (
        <Badge tone="success">
          <span className="inline-flex items-center gap-1">
            <CircleCheck aria-hidden className="size-3.5" />
            {tc('done')}
          </span>
        </Badge>
      );
    }
    if (item.kind === 'ASSESSMENT_DUE' && item.href) {
      return (
        <Button asChild variant="secondary">
          <Link href={item.href}>
            {tc('openExam')}
            <span className="sr-only"> {item.title}</span>
          </Link>
        </Button>
      );
    }
    return null;
  };

  const Item = ({ item, showPast = false }: { item: CalendarItem; showPast?: boolean }) => {
    const Icon = ICON[item.kind];
    const far = distance(item, showPast);
    return (
      <li className="flex items-start gap-4 py-3">
        {/* La fecha en baldosa (4/10), como en el panel: el día se lee de un vistazo. */}
        <span
          aria-hidden="true"
          className="bg-surface-sunken rounded-control flex w-12 shrink-0 flex-col items-center py-1.5"
        >
          <span className="type-overline text-text-muted uppercase">
            {format
              .dateTime(new Date(item.at), {
                month: 'short',
                ...(isDateOnly(item) ? { timeZone: 'UTC' } : {}),
              })
              .replace('.', '')}
          </span>
          <span className="type-heading text-text">
            {format.dateTime(new Date(item.at), {
              day: 'numeric',
              ...(isDateOnly(item) ? { timeZone: 'UTC' } : {}),
            })}
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="type-caption text-text-muted m-0 inline-flex items-center gap-1.5">
            <Icon className="size-3.5" aria-hidden="true" />
            {tc(`kind.${item.kind}`)}
            {far && <> · {far}</>}
          </p>
          <p className={cn('type-body-emphasis m-0', item.done && 'text-text-muted')}>
            {isDateOnly(item) ? item.programName : item.title}
          </p>
          <p className="type-body m-0">{when(item)}</p>
          {/* De qué programa es; en las fechas de la cohorte, el nombre de la cohorte. */}
          <p className="type-caption text-text-muted m-0">
            {isDateOnly(item) ? item.title : item.programName}
          </p>
          {item.description && (
            <p className="type-caption text-text-muted m-0 mt-1">{item.description}</p>
          )}
        </div>
        <div className="shrink-0 self-center">
          <Action item={item} />
        </div>
      </li>
    );
  };

  const Group = ({ bucket }: { bucket: Bucket }) => {
    const rows = buckets[bucket];
    return (
      <section aria-labelledby={`agenda-${bucket}`} className="mt-4 first:mt-0">
        <h3 id={`agenda-${bucket}`} className="type-overline text-text-muted m-0 uppercase">
          {tc(`bucket.${bucket}`)}
        </h3>
        {rows.length === 0 ? (
          <p className="type-body text-text-muted m-0 py-3">{tc(`nothing.${bucket}`)}</p>
        ) : (
          <ul className="divide-border-muted divide-y">
            {rows.map((item) => (
              <Item key={item.id} item={item} />
            ))}
          </ul>
        )}
      </section>
    );
  };

  return (
    <Page enter>
      <PageHeader title={tc('title')} description={tc('description')} />

      {items.length === 0 ? (
        <EmptyState
          icon={<CalendarDays />}
          title={tc('empty')}
          titleAs="p"
          action={
            <Button asChild variant="secondary">
              <Link href="/aprender">{tc('emptyAction')}</Link>
            </Button>
          }
        >
          {tc('emptyHint')}
        </EmptyState>
      ) : (
        <>
          {access.length > 0 && (
            <ul className="m-0 list-none space-y-1 p-0">
              {access.map((item) => (
                <li key={item.id} className="type-body text-text-muted m-0 flex items-start gap-2">
                  <CalendarDays aria-hidden className="mt-1 size-4 shrink-0" />
                  {tc('accessUntil', {
                    cohort: item.programName,
                    // Con año: «faltan 362 días» y «20 de septiembre» sin año se leen como hoy.
                    date: format.dateTime(new Date(item.at), {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    }),
                    days: daysUntil(item),
                  })}
                </li>
              ))}
            </ul>
          )}

          {next && <NextUp item={next} when={when(next)} distance={distance(next)} />}

          <PageSection title={tc('upcoming')} id="proximo" card>
            {upcoming.length === 0 ? (
              <p className="type-body text-text-muted">{tc('nothingUpcoming')}</p>
            ) : (
              <>
                {/* Un tramo vacío no se pinta (8/10); si toda la semana está libre, una línea. */}
                {buckets.today.length + buckets.week.length === 0 && (
                  <p className="type-body text-text-muted m-0 pb-2">{tc('freeWeek')}</p>
                )}
                {buckets.today.length > 0 && <Group bucket="today" />}
                {buckets.week.length > 0 && <Group bucket="week" />}
                {buckets.later.length > 0 && <Group bucket="later" />}
              </>
            )}
          </PageSection>
          {past.length > 0 && (
            <details className="group">
              <summary className="type-body-emphasis min-h-touch inline-flex cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
                {tc('past', { count: past.length })}
                <ChevronDown
                  aria-hidden
                  className="duration-normal ease-standard size-4 transition-transform group-open:rotate-180"
                />
              </summary>
              <ul className="divide-border-muted bg-surface-base border-border-muted rounded-card mt-2 divide-y border px-4 sm:px-5">
                {past.map((item) => (
                  <Item key={item.id} item={item} showPast />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </Page>
  );
}

/**
 * Lo próximo (8/10): la sesión o el plazo que viene, en grande y con su acción, sobre el azul de
 * la marca como el héroe del panel. Lo demás sigue en la agenda.
 */
async function NextUp({
  item,
  when,
  distance,
}: {
  item: CalendarItem;
  when: string;
  distance: string | null;
}) {
  const tc = await getTranslations('learn.calendar');
  const Icon = ICON[item.kind];
  const live = item.kind === 'LIVE_SESSION';
  return (
    <section
      aria-labelledby="calendario-proximo"
      className="bg-accent-base text-text-on-accent rounded-card motion-enter-md flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
    >
      <div className="min-w-0 space-y-2">
        <p className="type-overline m-0 inline-flex items-center gap-1.5 uppercase opacity-90">
          <Icon aria-hidden className="size-4 shrink-0" />
          {tc('next')} · {tc(`kind.${item.kind}`)}
          {distance && <> · {distance}</>}
        </p>
        <h2 id="calendario-proximo" className="type-heading m-0 text-balance">
          {item.title}
        </h2>
        <p className="type-body m-0 opacity-90">
          {when} · {item.programName}
        </p>
      </div>
      <div className="shrink-0">
        {live ? (
          item.joinable && item.href ? (
            <Button asChild size="lg" variant="secondary">
              <a href={item.href} target="_blank" rel="noopener noreferrer">
                <Video aria-hidden className="size-4 shrink-0" />
                {tc('join')}
                <span className="sr-only"> {tc('newTab')}</span>
              </a>
            </Button>
          ) : (
            <p className="type-caption m-0 max-w-[16rem] opacity-90">{tc('joinLater')}</p>
          )
        ) : (
          item.href && (
            <Button asChild size="lg" variant="secondary">
              <Link href={item.href}>
                <ClipboardCheck aria-hidden className="size-4 shrink-0" />
                {tc('openExam')}
              </Link>
            </Button>
          )
        )}
      </div>
    </section>
  );
}
