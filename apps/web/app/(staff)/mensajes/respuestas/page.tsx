/**
 * `/mensajes/respuestas` (14/12, Cristian): las respuestas rápidas propias del equipo, con su
 * `/atajo`. Se usan en la caja del chat junto a las sugeridas del bot. `cohort.manage`.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { requireCapability } from '@/lib/authz/with-capability';
import { getRequestContext } from '@/lib/authz/request-context';
import { Page, PageHeader } from '@/components/templates/page';
import { Breadcrumbs } from '@fluxus-ui/ui/markup';
import { listSavedReplies } from '@/features/messaging/server/saved-replies.service';
import { SavedRepliesEditor } from './saved-replies-editor';

export const metadata: Metadata = { title: 'Respuestas rápidas' };

export default async function SavedRepliesPage() {
  await requireCapability('cohort.manage');
  const ctx = await getRequestContext();
  const [replies, t, tc] = await Promise.all([
    listSavedReplies(ctx.institution.id),
    getTranslations('messaging.savedReplies'),
    getTranslations('crumbs'),
  ]);
  return (
    <Page>
      <PageHeader
        back={
          <Breadcrumbs
            link={Link}
            label={tc('label')}
            items={[
              { label: tc('home'), href: '/inicio' },
              { label: t('inbox'), href: '/mensajes' },
              { label: t('title') },
            ]}
          />
        }
        title={t('title')}
        description={t('description')}
      />
      <SavedRepliesEditor replies={replies} />
    </Page>
  );
}
