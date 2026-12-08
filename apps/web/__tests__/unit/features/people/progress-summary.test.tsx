/** @jest-environment node */
/**
 * El avance en una lista (7/12): lo básico a la vista y el componente y la última actividad en
 * «Ver más»; en la ficha, todo. SSOT: app/(staff)/personas/progress-summary.tsx.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import type { EnrollmentProgress } from '@/features/cohorts/server/progress.service';

type Messages = Record<string, unknown>;
const read = (root: Messages, path: string) =>
  path.split('.').reduce<unknown>((node, part) => (node as Messages)?.[part], root);

jest.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => {
    const root = read(jest.requireActual('@/messages/es-CO.json'), namespace) as Messages;
    return (key: string, values: Record<string, unknown> = {}) =>
      String(read(root, key)).replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));
  },
  getFormatter: async () => ({ dateTime: () => '16/11/2026' }),
}));
jest.mock('@/components/atoms/progress-bar', () => ({
  ProgressBar: ({ percent }: { percent: number }) => <span data-bar={percent} />,
}));
// El botón es de cliente: aquí, una marca que separa lo de dentro de lo de fuera.
jest.mock('@/components/molecules/see-more', () => ({
  SeeMore: ({ label, children }: { label: React.ReactNode; children: React.ReactNode }) => (
    <span data-see-more="">
      <b>{label}</b>
      <i>{children}</i>
    </span>
  ),
}));

import { ProgressSummary } from '@/app/(staff)/personas/progress-summary';

const progress: EnrollmentProgress = {
  enrollmentId: 'e1',
  personId: 'p1',
  cohortId: 'c1',
  cohortCode: 'BACH-2026-3',
  programName: 'Bachillerato',
  status: 'ACTIVE',
  enrolledAt: '2026-10-01T12:00:00.000Z',
  assigned: 40,
  evidenceCompleted: 16,
  manualCompleted: 0,
  percent: 40,
  assessmentsTaken: 3,
  assessmentsPassed: 2,
  lastActivityAt: '2026-11-16T12:00:00.000Z',
  atRisk: true,
  currentModule: { name: 'Ciclo IV', index: 2, total: 4, done: false },
};

it('en una lista: la barra, el porcentaje y «En riesgo» a la vista; lo demás en «Ver más»', async () => {
  const html = renderToStaticMarkup(
    await ProgressSummary({ progress, compact: { name: 'Gómez, Laura' } })
  );
  const [outside, inside] = html.split('<i>');
  expect(outside).toContain('data-bar="40"');
  expect(outside).toContain('>40 %<');
  expect(outside).toContain('En riesgo');
  expect(outside).toContain('Ver más<span class="sr-only"> del avance de Gómez, Laura</span>');
  expect(outside).not.toContain('Componente 2 de 4');
  expect(inside).toContain('Componente 2 de 4: Ciclo IV');
  expect(inside).toContain('Última actividad: 16/11/2026');
});

it('en la ficha, todo a la vista y sin «Ver más»', async () => {
  const html = renderToStaticMarkup(await ProgressSummary({ progress }));
  expect(html).not.toContain('data-see-more');
  expect(html).toContain('Componente 2 de 4: Ciclo IV');
  expect(html).toContain('Última actividad: 16/11/2026');
});
