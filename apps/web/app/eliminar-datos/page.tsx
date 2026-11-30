/** `/eliminar-datos` (30/11): cómo pedir la supresión; lo que se borra sale de `anonymize.service`. */

import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getRequestContext } from '@/lib/authz/request-context';
import { cn } from '@/lib/utils';
import { lexend } from '@/app/fonts/site';
import { whatsappUrl } from '@/features/marketing/contact-links';
import { SiteContainer } from '@/features/marketing/site-container';
import { SiteHeader } from '@/features/marketing/sections/site-header';
import { SiteFooter } from '@/features/marketing/sections/site-footer';
import '@/features/marketing/site.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('dataDeletion');
  return {
    title: t('meta.title'),
    description: t('meta.description'),
    alternates: { canonical: '/eliminar-datos' },
  };
}

const H2 = 'm-0 text-xl font-semibold text-[var(--site-navy)]';
const BODY = 'site-body m-0';

export default async function DataDeletionPage() {
  const ctx = await getRequestContext();
  const t = await getTranslations('dataDeletion');
  const { supportEmail, supportPhone } = ctx.institution;
  const contact = [
    { label: t('email'), value: supportEmail, href: `mailto:${supportEmail}` },
    { label: t('phone'), value: supportPhone, href: whatsappUrl(supportPhone) },
  ].flatMap(({ label, value, href }) => (value && href ? [{ label, value, href }] : []));

  return (
    <div className={cn('site theme-light-scope min-h-screen', lexend.variable)}>
      <SiteHeader signedIn={ctx.person !== null} />
      <main id="contenido" className="bg-[var(--site-bg)]">
        <SiteContainer className="max-w-[48rem] space-y-10 py-12 lg:py-16">
          <header className="space-y-4">
            <p className="site-eyebrow m-0">{t('eyebrow')}</p>
            <h1 className="site-h1 m-0 text-balance">{t('title')}</h1>
            <p className="site-lead m-0">{t('intro')}</p>
          </header>

          <section id="pasos" aria-labelledby="pasos-title" className="space-y-4">
            <h2 id="pasos-title" className={H2}>
              {t('stepsTitle')}
            </h2>
            <ol className="m-0 list-decimal space-y-2 pl-6">
              {(t.raw('steps') as string[]).map((text) => (
                <li key={text} className="site-body">
                  {text}
                </li>
              ))}
            </ol>
            <dl className="m-0 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
              {contact.map((row) => (
                <div key={row.label} className="contents">
                  <dt className="site-small m-0 font-semibold">{row.label}</dt>
                  <dd className={cn(BODY, 'break-words')}>
                    <a href={row.href} className="site-link">
                      {row.value}
                    </a>
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section id="se-elimina" aria-labelledby="se-elimina-title" className="space-y-4">
            <h2 id="se-elimina-title" className={H2}>
              {t('deletedTitle')}
            </h2>
            <ul className="m-0 list-disc space-y-2 pl-6">
              {(t.raw('deleted') as string[]).map((text) => (
                <li key={text} className="site-body">
                  {text}
                </li>
              ))}
            </ul>
          </section>

          <section id="se-conserva" aria-labelledby="se-conserva-title" className="space-y-4">
            <h2 id="se-conserva-title" className={H2}>
              {t('keptTitle')}
            </h2>
            <p className={BODY}>{t('kept')}</p>
          </section>

          <section id="plazo" aria-labelledby="plazo-title" className="space-y-4">
            <h2 id="plazo-title" className={H2}>
              {t('timeTitle')}
            </h2>
            <p className={BODY}>{t('time')}</p>
            <p className={BODY}>
              <a href={ctx.institution.dataPolicyUrl ?? '/politica-de-datos'} className="site-link">
                {t('policy')}
              </a>
            </p>
          </section>
        </SiteContainer>
      </main>
      <SiteFooter
        institution={{
          name: ctx.institution.name,
          supportEmail,
          supportPhone,
          dataPolicyUrl: ctx.institution.dataPolicyUrl,
        }}
        signedIn={ctx.person !== null}
      />
    </div>
  );
}
