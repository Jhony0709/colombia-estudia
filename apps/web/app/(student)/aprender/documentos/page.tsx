/**
 * `/aprender/documentos` — «Mis documentos» (14/12, Cristian): lo que la persona guarda en su
 * cuenta (documento, certificados de notas, diploma) y lo que el equipo subió por ella.
 * SSOT: reference/01-routing/routes.md.
 */

import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { getRequestContext } from '@/lib/authz/request-context';
import { Page, PageHeader } from '@/components/templates/page';
import { listPersonDocuments } from '@/features/people/server/documents.service';
import { PersonDocuments } from '@/features/people/components/person-documents';

export const metadata: Metadata = { title: 'Mis documentos' };

export default async function MyDocumentsPage() {
  const ctx = await getRequestContext();
  const [t, format] = await Promise.all([getTranslations('documents'), getFormatter()]);
  if (!ctx.person) return null;
  const documents = await listPersonDocuments({
    institutionId: ctx.institution.id,
    personId: ctx.person.id,
  });
  return (
    <Page>
      <PageHeader title={t('title')} description={t('description')} />
      <PersonDocuments
        personId={ctx.person.id}
        audience="self"
        documents={documents.map((doc) => ({
          ...doc,
          createdLabel: format.dateTime(new Date(doc.createdAt), { dateStyle: 'medium' }),
        }))}
      />
    </Page>
  );
}
