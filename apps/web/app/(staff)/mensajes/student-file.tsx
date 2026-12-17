/**
 * La ficha de la persona enlazada, al lado del chat (6/12): quién es, su matrícula con el avance
 * y, para quien cobra, la cartera. Cada bloque enlaza a su página: aquí se mira, allá se hace.
 */

import type { Route } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { StudentFile as File } from '@/features/messaging/server/student-file.service';
import { StatusBadge } from '@/components/molecules/status-badge/StatusBadge';
import { EntityLink } from '@/components/molecules/entity-link';
import { ProgressSummary } from '../personas/progress-summary';

const LINK = 'text-text-link min-h-touch inline-flex items-center underline underline-offset-4';

export async function StudentFile({
  name,
  href,
  cohortHref = null,
  file,
}: {
  name: string;
  /** Su ficha, si quien mira puede abrirla; sin ella, solo el nombre. */
  href: string | null;
  /** La cohorte de su matrícula, si quien mira puede abrirla. */
  cohortHref?: string | null;
  /** Nulo si no se pudo leer: la ficha se queda en el nombre y el enlace. */
  file: File | null;
}) {
  const [t, format] = await Promise.all([getTranslations('messaging.file'), getFormatter()]);
  const cop = (amount: number) =>
    format.number(amount, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  const enrollment = file?.enrollment ?? null;
  return (
    <div className="space-y-4">
      <div>
        <p className="type-body-emphasis text-text m-0">{name}</p>
        {file?.route && (
          <p className="type-caption text-text-muted m-0">
            {t('route', {
              grade: file.route.lastApprovedGrade,
              start: file.route.startGrade,
              count: file.route.components,
            })}
          </p>
        )}
        {href && (
          <Link href={href as Route} className={LINK}>
            {t('open')}
          </Link>
        )}
      </div>

      {file && (
        <section
          aria-label={t('enrollment')}
          className="border-border-muted space-y-2 border-t pt-4"
        >
          <h3 className="type-overline text-text-muted m-0 uppercase">{t('enrollment')}</h3>
          {enrollment ? (
            <>
              <p className="m-0 flex flex-wrap items-center gap-2">
                <EntityLink href={cohortHref} className="type-body-emphasis">
                  {enrollment.cohortCode}
                </EntityLink>
                <StatusBadge domain="enrollment" status={enrollment.status} />
              </p>
              {enrollment.progress && <ProgressSummary progress={enrollment.progress} />}
              {file.more > 0 && (
                <p className="type-caption text-text-muted m-0">
                  {t('more', { count: file.more })}
                </p>
              )}
              <Link
                href={`/cohortes/${enrollment.cohortId}/matriculas/${enrollment.id}` as Route}
                className={LINK}
              >
                {t('openEnrollment')}
              </Link>
            </>
          ) : (
            <p className="type-body text-text-muted m-0">{t('noEnrollment')}</p>
          )}
        </section>
      )}

      {file?.account && enrollment && (
        <section aria-label={t('account')} className="border-border-muted space-y-2 border-t pt-4">
          <h3 className="type-overline text-text-muted m-0 uppercase">{t('account')}</h3>
          <p className="m-0">
            <StatusBadge domain="account" status={file.account.status} />
          </p>
          {file.account.status !== 'NO_PLAN' && (
            <dl className="type-body text-text m-0 grid grid-cols-2 gap-2">
              <div>
                <dt className="type-caption text-text-muted">{t('pending')}</dt>
                <dd className="m-0">{cop(file.account.pending)}</dd>
              </div>
              <div>
                <dt className="type-caption text-text-muted">{t('overdue')}</dt>
                <dd className="m-0">{cop(file.account.overdue)}</dd>
              </div>
            </dl>
          )}
          <Link href={`/cartera/${enrollment.id}` as Route} className={LINK}>
            {t('openAccount')}
          </Link>
        </section>
      )}
    </div>
  );
}
