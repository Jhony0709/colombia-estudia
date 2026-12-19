/**
 * La mesa de trabajo de un chat (6/12): la cola a la izquierda, la conversación en el centro y
 * la ficha a la derecha, para atender sin abrir tres páginas. La ficha va al lado desde `xl` y la
 * cola desde 1400 px; por debajo, la ficha queda encima del hilo, como hasta ahora, y a la cola
 * se vuelve por las migas. Solo pinta: los datos y el permiso los pone la página.
 */

import type { Route } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import type {
  ConversationDetail,
  ConversationRow,
  ConversationView as Queue,
} from '@/features/messaging/server/conversations.service';
import type { StudentFile as File } from '@/features/messaging/server/student-file.service';
import type { QuickReply } from '@/features/messaging/quick-replies';
import { Page, PageHeader } from '@/components/templates/page';
import { Breadcrumbs } from '@fluxus-ui/ui/markup';
import { Alert } from '@/components/atoms/alert';
import { Badge } from '@fluxus-ui/ui/markup';
import { Card } from '@/components/atoms/card';
import { cn } from '@/lib/utils';
import { EntityLink } from '@/components/molecules/entity-link';
import { CHANNEL_FEATURES } from '@/features/messaging/channels';
import { AutoRefresh } from './auto-refresh';
import { ChatShortcuts } from './chat-shortcuts';
import { FilePanel, FilePanelButton, FilePanelProvider } from './file-panel';
import { STATUS_VARIANT } from './status';
import {
  CloseAction,
  CreatePersonAction,
  FollowUpAction,
  PaymentLinkAction,
  QuickChargeAction,
  LinkByEmailAction,
  ServiceRequestsAction,
  ReplyForm,
  TakeAction,
  type TeamReply,
} from './conversation-actions';
import { InboxRail } from './inbox-rail';
import { MessageText } from './message-text';
import { MessageMedia } from './message-media';
import { QuoteButton, ReplyTargetProvider } from './reply-target';
import { ScrollToLatest } from './scroll-to-latest';
import { StudentFile } from './student-file';
import { ThreadItem, ThreadList } from './thread-motion';
import type { PendingContinue } from '@/features/learn/server/continue.service';
import { EnrollSheet } from '../cohortes/[cohortId]/enrollment-actions';

// Un carril que se queda a la vista mientras el hilo baja; si no cabe, se desplaza él.
const PINNED = 'sticky top-6 max-h-[calc(100dvh-3.5rem)] self-start overflow-y-auto';

export async function ConversationView({
  conversation,
  file,
  personHref,
  cohortHref = null,
  personId,
  can,
  queue,
  quickReplies,
  teamReplies = [],
  stamps,
  now,
  wantsToContinue = null,
}: {
  conversation: ConversationDetail;
  /** Pidió seguir con su bachillerato desde «Terminaste» (17/12): matricularla desde aquí. */
  wantsToContinue?: PendingContinue | null;
  /** La matrícula y la cartera de la persona enlazada; nulo sin persona o si no se pudo leer. */
  file: File | null;
  /** La ficha de la persona enlazada, si quien mira puede abrirla (`staffLinks`). */
  personHref: string | null;
  /** La cohorte de su matrícula, igual. */
  cohortHref?: string | null;
  /** Quien mira. */
  personId: string;
  can: { createPerson: boolean; charge: boolean };
  queue: { view: Queue; rows: ConversationRow[]; waiting: number };
  quickReplies: QuickReply[];
  /** Las respuestas rápidas propias del equipo (14/12). */
  teamReplies?: TeamReply[];
  /** Las huellas con las que se pintó: la del chat y la de la bandeja. */
  stamps: { conversation: string; inbox: string };
  now: Date;
}) {
  const [t, tCrumbs, format] = await Promise.all([
    getTranslations('messaging'),
    getTranslations('crumbs'),
    getFormatter(),
  ]);
  const name = conversation.contactName ?? `+${conversation.contact}`;
  const mine = conversation.status === 'OPEN' && conversation.assignedToId === personId;
  const takenByOther = conversation.status === 'OPEN' && !mine;
  const { createPerson: canCreatePerson, charge: canCharge } = can;
  const features = CHANNEL_FEATURES[conversation.channel];
  const canQuote = mine && conversation.canReply && features.quote;
  // El chat de después y el de antes en la cola; si este no está en ella, el primero.
  const at = queue.rows.findIndex((row) => row.id === conversation.id);
  const after = queue.rows[at + 1] ?? (at === -1 ? queue.rows[0] : undefined);
  const before = at > 0 ? queue.rows[at - 1] : undefined;
  const linked = Boolean(conversation.personName && conversation.personCode);
  const showCharge = Boolean(conversation.charge && canCharge);
  const showQuick = Boolean(conversation.quick && canCharge);
  // Lo que hay en la ficha, para el botón que la abre en el teléfono; sin nada, no hay botón.
  const fileHint = [
    linked && conversation.personName,
    conversation.intake && t(`intake.${conversation.intake.kind}`),
    showCharge && t('charge.title'),
    showQuick && t('quick.title'),
  ].filter(Boolean);

  return (
    <Page wide>
      <AutoRefresh stamp={stamps.inbox} />
      <AutoRefresh stamp={stamps.conversation} conversationId={conversation.id} seconds={5} />
      <PageHeader
        back={
          <Breadcrumbs
            link={Link}
            label={tCrumbs('label')}
            items={[
              { label: t('home'), href: '/inicio' },
              { label: t('title'), href: '/mensajes' },
              { label: name },
            ]}
          />
        }
        overline={`+${conversation.contact}`}
        title={name}
        description={
          // Desde `xl` lo dice la ficha, al lado.
          conversation.personName ? (
            <EntityLink href={personHref} className="xl:hidden">
              {t('student', { name: conversation.personName })}
            </EntityLink>
          ) : undefined
        }
        action={
          <Badge tone={STATUS_VARIANT[conversation.status]}>
            {t(`status.${conversation.status}`)}
          </Badge>
        }
      />

      <FilePanelProvider>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] min-[1400px]:grid-cols-[17rem_minmax(0,1fr)_19rem]">
          <FilePanel
            label={t('file.label', { name })}
            className={cn(
              'min-w-0 space-y-6 xl:col-start-2 xl:row-start-1 min-[1400px]:col-start-3',
              'xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3.5rem)] xl:self-start xl:overflow-y-auto'
            )}
          >
            <Card title={t('file.person')} as="h2">
              {conversation.personName && conversation.personCode ? (
                <StudentFile
                  name={conversation.personName}
                  href={personHref}
                  cohortHref={cohortHref}
                  file={file}
                />
              ) : (
                <div className="space-y-4">
                  <p className="type-body text-text-muted m-0">{t('file.unlinked')}</p>
                  {canCreatePerson && <LinkByEmailAction conversationId={conversation.id} />}
                </div>
              )}
            </Card>
            {wantsToContinue && (
              <Card
                title={t('continue.title')}
                description={t('continue.description', {
                  grade: wantsToContinue.lastApprovedGrade ?? '—',
                  from: wantsToContinue.module.position,
                  count: wantsToContinue.components,
                  cohort: wantsToContinue.cohort.code,
                })}
              >
                <div className="space-y-3">
                  {wantsToContinue.handle ? (
                    <EnrollSheet
                      cohortId={wantsToContinue.cohort.id}
                      disabled={!wantsToContinue.cohort.open}
                      modules={wantsToContinue.cohort.modules}
                      initialHandle={wantsToContinue.handle}
                      initialStartsAt={
                        wantsToContinue.module.isFirst
                          ? ''
                          : String(wantsToContinue.module.position)
                      }
                      progression={wantsToContinue.cohort.progression}
                      triggerLabel={t('continue.enroll', { from: wantsToContinue.module.position })}
                    />
                  ) : (
                    <p className="type-body text-text-muted m-0">{t('continue.noHandle')}</p>
                  )}
                  <p className="type-caption text-text-muted m-0">{t('continue.thenCharge')}</p>
                </div>
              </Card>
            )}
            {conversation.intake && (
              <Card
                title={t(`intake.${conversation.intake.kind}`)}
                description={conversation.intake.complete ? undefined : t('intake.incomplete')}
                action={
                  conversation.intake.kind === 'ENROLL' &&
                  conversation.intake.complete &&
                  !conversation.personCode &&
                  canCreatePerson ? (
                    <CreatePersonAction conversationId={conversation.id} />
                  ) : undefined
                }
              >
                <dl className="grid gap-4">
                  {conversation.intake.fields.map((f) => (
                    <div key={f.label}>
                      <dt className="type-overline text-text-muted uppercase">{f.label}</dt>
                      <dd className="type-body text-text break-words">{f.value}</dd>
                    </div>
                  ))}
                </dl>
                {conversation.intake.consentAt && (
                  <p className="type-caption text-text-muted mt-4">
                    {t('intake.consent', {
                      at: format.dateTime(new Date(conversation.intake.consentAt), {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }),
                    })}
                  </p>
                )}
              </Card>
            )}
            {conversation.charge && showCharge && (
              <Card
                title={t('charge.title')}
                description={mine ? t('charge.hint') : t('charge.takeFirst')}
                action={
                  mine ? (
                    <PaymentLinkAction
                      conversationId={conversation.id}
                      hasEmail={conversation.charge.hasEmail}
                      canChat={conversation.canReply}
                    />
                  ) : undefined
                }
              >
                <p className="type-body text-text m-0">
                  {t('charge.next', {
                    position: conversation.charge.position,
                    amount: format.number(conversation.charge.amount, {
                      style: 'currency',
                      currency: 'COP',
                      maximumFractionDigits: 0,
                    }),
                    date: format.dateTime(new Date(`${conversation.charge.dueOn}T00:00:00Z`), {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'UTC',
                    }),
                  })}
                </p>
              </Card>
            )}
            {conversation.services &&
              canCharge &&
              (conversation.services.open.length > 0 ||
                conversation.services.can.STUDY_CERTIFICATE ||
                conversation.services.can.GRADUATION) && (
                <Card
                  title={t('services.title')}
                  description={mine ? t('services.hint') : t('charge.takeFirst')}
                >
                  {mine ? (
                    <ServiceRequestsAction
                      conversationId={conversation.id}
                      open={conversation.services.open}
                      can={conversation.services.can}
                      hasEmail={conversation.services.hasEmail}
                      canChat={conversation.canReply}
                    />
                  ) : (
                    <ul className="type-body text-text m-0 list-none space-y-1 p-0">
                      {conversation.services.open.map((r) => (
                        <li key={r.id} className="font-mono">
                          {r.code}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
            {conversation.quick && showQuick && (
              <Card
                title={t('quick.title')}
                description={mine ? t('quick.hint') : t('charge.takeFirst')}
              >
                {mine && (
                  <QuickChargeAction
                    conversationId={conversation.id}
                    stages={conversation.quick.stages}
                    hasEmail={conversation.quick.hasEmail}
                    canChat={conversation.canReply}
                  />
                )}
              </Card>
            )}
          </FilePanel>

          <div className="max-w-measure min-w-0 space-y-6 xl:col-start-1 xl:row-start-1 min-[1400px]:col-start-2">
            <ReplyTargetProvider>
              <section aria-label={t('thread.label', { name })}>
                {conversation.messages.length === 0 ? (
                  <p className="type-body text-text-muted">{t('thread.empty')}</p>
                ) : (
                  <ThreadList className="space-y-3">
                    {conversation.messages.map((m) => (
                      <ThreadItem
                        key={m.id}
                        inbound={m.inbound}
                        className={cn('flex', m.inbound ? 'justify-start' : 'justify-end')}
                      >
                        <div
                          className={cn(
                            'rounded-card min-w-0 max-w-[85%] space-y-1 border px-4 py-2',
                            m.inbound
                              ? 'bg-surface-base border-border-muted'
                              : m.fromBot
                                ? 'bg-surface-sunken border-border-muted'
                                : 'bg-status-info-muted border-transparent'
                          )}
                        >
                          <p className="type-caption text-text-muted m-0">
                            {m.inbound
                              ? name
                              : m.fromBot
                                ? t('thread.bot')
                                : (m.authorName ?? t('thread.team'))}
                            {' · '}
                            <time dateTime={m.at}>
                              {format.dateTime(new Date(m.at), {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false,
                              })}
                            </time>
                          </p>
                          {m.replyTo && (
                            <p className="border-accent-base bg-surface-sunken rounded-control type-caption text-text-muted m-0 line-clamp-2 border-l-4 px-2 py-1">
                              {m.replyTo.inbound ? name : t('thread.team')}: {m.replyTo.body}
                            </p>
                          )}
                          {m.media && <MessageMedia media={m.media} />}
                          {/* Sin leyenda, el texto de un archivo es `[audio]`: con el archivo sobra. */}
                          {!(m.media && /^\[\w+\]$/.test(m.body)) && (
                            <MessageText text={m.body} format={features.format} />
                          )}
                          {m.buttons.length > 0 && (
                            <ul
                              aria-label={t('thread.buttons')}
                              className="m-0 flex list-none flex-wrap gap-2 p-0 pt-1"
                            >
                              {m.buttons.map((b) => (
                                <li
                                  key={b}
                                  className="rounded-control border-border-muted bg-surface-base type-caption text-text-link border px-3 py-1"
                                >
                                  {b}
                                </li>
                              ))}
                            </ul>
                          )}
                          {canQuote && m.inbound && (
                            <QuoteButton id={m.id} body={m.body.slice(0, 160)} author={name} />
                          )}
                        </div>
                      </ThreadItem>
                    ))}
                  </ThreadList>
                )}
              </section>

              <section className="border-border-muted space-y-4 border-t pt-6">
                <ScrollToLatest count={conversation.messages.length} />
                {fileHint.length > 0 && (
                  <FilePanelButton label={t('file.show')} hint={fileHint.join(' · ')} />
                )}
                {mine ? (
                  <>
                    {conversation.canReply ? (
                      <ReplyForm
                        conversationId={conversation.id}
                        features={features}
                        quickReplies={quickReplies}
                        teamReplies={teamReplies}
                      />
                    ) : (
                      <>
                        <Alert severity="warning">{t('thread.noReply')}</Alert>
                        {conversation.canFollowUp && (
                          <FollowUpAction conversationId={conversation.id} />
                        )}
                        {conversation.followedUp && (
                          <p className="type-caption text-text-muted m-0">
                            {t('actions.followUpSent')}
                          </p>
                        )}
                        {/* Con la caja, cerrar va en su «+». */}
                        <CloseAction conversationId={conversation.id} />
                      </>
                    )}
                  </>
                ) : takenByOther ? (
                  <p className="type-body text-text-muted m-0">
                    {t('thread.takenByOther', { name: conversation.assignedToName ?? t('nobody') })}
                  </p>
                ) : (
                  <TakeAction conversationId={conversation.id} />
                )}
                {/* Sin la cola al lado (por debajo de 1400 px ni J/K en el teléfono), el siguiente va aquí. */}
                {after && (
                  <Link
                    href={`/mensajes/${after.id}` as Route}
                    className="text-text-link type-caption min-h-touch inline-flex items-center underline underline-offset-4 min-[1400px]:hidden"
                  >
                    {t('thread.next')}
                  </Link>
                )}
              </section>
            </ReplyTargetProvider>
            <ChatShortcuts
              prev={before ? `/mensajes/${before.id}` : null}
              next={after ? `/mensajes/${after.id}` : null}
            />
          </div>

          {/* Después del hilo: con el teclado se llega antes a responder que a la cola. */}
          <div
            className={cn(
              'hidden min-[1400px]:col-start-1 min-[1400px]:row-start-1 min-[1400px]:block',
              PINNED
            )}
          >
            <InboxRail
              view={queue.view}
              rows={queue.rows}
              waiting={queue.waiting}
              activeId={conversation.id}
              now={now}
            />
          </div>
        </div>
      </FilePanelProvider>
    </Page>
  );
}
