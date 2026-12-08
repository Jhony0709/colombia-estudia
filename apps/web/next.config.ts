import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./lib/i18n/request.ts');

const nextConfig: NextConfig = {
  // Next 15.5 moved this out of `experimental` (build warning on 15/9).
  typedRoutes: true,
  // Sin `x-powered-by: Next.js`: no aporta nada y anuncia el framework (C-14, 7/12).
  poweredByHeader: false,
  // Solo `next dev`: deja que un celular en la red local cargue /_next/* y el HMR.
  // Definirlo activa el bloqueo para cualquier otro origen que no sea localhost.
  allowedDevOrigins: ['192.168.1.*'],
  // Sentry's OpenTelemetry instrumentation uses dynamic requires; bundling it produces
  // "Critical dependency: the request of a dependency is an expression" warnings.
  // Keeping these packages external is what Sentry documents for Next 15.
  serverExternalPackages: ['import-in-the-middle', 'require-in-the-middle'],
  transpilePackages: [
    '@colombia-estudia/domain',
    '@colombia-estudia/types',
    '@colombia-estudia/design-tokens',
  ],
  // 20/9: las URL toman el vocabulario del cliente (examen, actividad). Las viejas siguen
  // llegando —enlaces en correos y notificaciones ya enviados— y aterrizan en las nuevas.
  async redirects() {
    return [
      {
        source: '/contenido/evaluaciones/:path*',
        destination: '/contenido/examenes/:path*',
        permanent: true,
      },
      {
        source: '/aprender/evaluacion/:path*',
        destination: '/aprender/examen/:path*',
        permanent: true,
      },
      {
        source: '/cohortes/:cohortId/entregas',
        destination: '/cohortes/:cohortId/actividades',
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
