/** @jest-environment node */
/**
 * La tabla de avance (7/12): la cartera de cada uno solo si se la pasan (quien cobra, en
 * `/avance`); el aliado no la ve. SSOT: features/cohorts/components/cohort-progress-view.tsx.
 */

import { renderToStaticMarkup } from 'react-dom/server';
import type { CohortProgress } from '@/features/cohorts/server/progress.service';

type Messages = Record<string, unknown>;
const read = (root: Messages, path: string) =>
  path.split('.').reduce<unknown>((node, part) => (node as Messages)?.[part], root);
const messages = () => jest.requireActual('@/messages/es-CO.json') as Messages;

jest.mock('next-intl/server', () => ({
  getTranslations: async (namespace: string) => (key: string) =>
    String(read(read(messages(), namespace) as Messages, key)),
  getFormatter: async () => ({ number: () => '50 %', dateTime: () => '16 nov' }),
}));
jest.mock('next-intl', () => ({
  useTranslations: (namespace: string) =>
    Object.assign((key: string) => String(read(read(messages(), namespace) as Messages, key)), {
      has: () => true,
    }),
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
jest.mock('@/components/molecules/stat-card', () => ({
  StatGrid: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  StatCard: () => null,
}));
// La tabla de la casa, reducida a encabezados y celdas.
jest.mock('@/components/molecules/data-table', () => ({
  DataTable: ({
    rows,
    columns,
  }: {
    rows: unknown[];
    columns: Array<{ key: string; header: string; cell: (r: unknown) => React.ReactNode }>;
  }) => (
    <table>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key}>{c.header}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {columns.map((c) => (
              <td key={c.key}>{c.cell(r)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  ),
}));

import { CohortProgressView } from '@/features/cohorts/components/cohort-progress-view';

const progress = {
  cohort: { id: 'c1', code: 'BACH', name: 'Bachillerato', programName: 'Bach', status: 'OPEN' },
  metrics: {
    enrollments: 2,
    active: 2,
    completionRate: 0,
    evidenceAverage: 0.5,
    manualAverage: 0,
    atRisk: 1,
    assessmentsTaken: 0,
    assessmentsPassed: 0,
    medianDaysToComplete: null,
  },
  rows: ['e1', 'e2'].map((id) => ({
    enrollmentId: id,
    personId: `p-${id}`,
    name: `Persona ${id}`,
    status: 'ACTIVE',
    enrolledAt: '2026-10-01',
    accessUntil: '2027-06-30',
    evidenceCompleted: 2,
    manualCompleted: 0,
    assigned: 4,
    assessmentsTaken: 0,
    assessmentsPassed: 0,
    lastActivityAt: null,
    atRisk: false,
  })),
} satisfies CohortProgress;

const render = async (accounts?: Map<string, 'OVERDUE' | 'NO_PLAN' | 'CURRENT'>) =>
  renderToStaticMarkup(
    await CohortProgressView({ progress, personLinks: true, exportHref: '/x.csv', accounts })
  );

it('sin cartera (el aliado, o quien no cobra) no hay columna Cartera', async () => {
  const html = await render();
  expect(html).not.toContain('<th>Cartera</th>');
  expect(html).not.toContain('/cartera/');
});

it('con cartera, el estado de cada uno lleva a su cartera; sin plan lo dice', async () => {
  const html = await render(new Map([['e1', 'OVERDUE']]));
  expect(html).toContain('<th>Cartera</th>');
  expect(html).toMatch(/<a href="\/cartera\/e1">.*Con cuota vencida/);
  expect(html).toMatch(/<a href="\/cartera\/e2">.*Sin plan de pagos/);
});
