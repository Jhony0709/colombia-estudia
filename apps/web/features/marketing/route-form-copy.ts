import 'server-only';

import { getTranslations } from 'next-intl/server';
import type { RouteFormCopy } from './route-form';
import type { GradePickerCopy } from './grade-picker';
import type { SiteVideosCopy } from './sections/site-videos';

/** Los textos del formulario «Conocer mi ruta», del servidor al componente de cliente. */
export async function routeFormCopy(): Promise<RouteFormCopy> {
  const t = await getTranslations('landing.routeForm');
  return {
    name: t('name'),
    grade: t('grade'),
    gradePlaceholder: t('gradePlaceholder'),
    grades: t.raw('grades') as string[],
    city: t('city'),
    submit: t('submit'),
    message: t.raw('message') as string,
    mailSubject: t('mailSubject'),
  };
}

/** Los textos de «¿Hasta qué grado llegaste?», del servidor al componente de cliente. */
export async function gradePickerCopy(): Promise<GradePickerCopy> {
  const t = await getTranslations('landing.gradePicker');
  const raw = (key: string) => t.raw(key) as string;
  return {
    question: t('question'),
    hint: t('hint'),
    summaryOne: raw('summaryOne'),
    summaryMany: raw('summaryMany'),
    cta: t('cta'),
    ctaFrom: raw('ctaFrom'),
    message: raw('message'),
    pathLabel: t('pathLabel'),
    done: t('done'),
    todo: t('todo'),
    diploma: t('diploma'),
    reply: t('reply'),
    register: t('register'),
    registerReply: t('registerReply'),
  };
}

/** Los textos de «Míralo en video». */
export async function siteVideosCopy(): Promise<SiteVideosCopy> {
  const t = await getTranslations('landing.videos');
  return {
    title: t('title'),
    play: t('play'),
    items: t.raw('items') as SiteVideosCopy['items'],
    descriptions: t.raw('descriptions') as SiteVideosCopy['descriptions'],
  };
}
