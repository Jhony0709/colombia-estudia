/** @jest-environment node */
/**
 * La ficha al lado de un chat (6/12): la matrícula y el avance para quien atiende; la cartera,
 * solo si el servicio la trajo (quien mira cobra). SSOT: app/(staff)/mensajes/student-file.tsx,
 * features/messaging/server/student-file.service.ts.
 */

import { renderToStaticMarkup } from 'react-dom/server';

type Messages = Record<string, unknown>;
const read = (root: Messages, path: string) =>
  path.split('.').reduce<unknown>((node, part) => (node as Messages)?.[part], root);
const messages = () => jest.requireActual('@/messages/es-CO.json') as Messages;

jest.mock('next-intl/server', () => ({
  getTranslations:
    async (namespace: string) =>
    (key: string, values: Record<string, unknown> = {}) =>
      String(read(read(messages(), namespace) as Messages, key)).replace(
        /\{(\w+)\}/g,
        (_, name: string) => String(values[name])
      ),
  getFormatter: async () => ({ number: (n: number) => `$${n}` }),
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
// Es asíncrona: aquí basta saber que se pinta con el avance de esa matrícula.
jest.mock('@/app/(staff)/personas/progress-summary', () => ({
  ProgressSummary: ({ progress }: { progress: { percent: number } }) => (
    <span data-percent={progress.percent} />
  ),
}));

const mockEnrollments = jest.fn();
const mockPerson = jest.fn();
const mockProgress = jest.fn();
const mockAccount = jest.fn();
jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({
  createTenantClient: () => ({
    enrollment: { findMany: mockEnrollments },
    person: { findFirst: mockPerson },
  }),
}));
jest.mock('@/features/cohorts/server/progress.service', () => ({
  progressByEnrollment: (...args: unknown[]) => mockProgress(...args),
}));
jest.mock('@/features/billing/server/billing.service', () => ({
  getAccount: (...args: unknown[]) => mockAccount(...args),
}));
jest.mock('@/features/people/server/people.service', () => ({
  // La activa más reciente; si no hay, la última (people.service.ts).
  mainEnrollmentId: (list: Array<{ id: string; status: string; enrolledAt: Date }>) => {
    const recent = [...list].sort((a, b) => b.enrolledAt.getTime() - a.enrolledAt.getTime());
    return (recent.find((e) => e.status === 'ACTIVE') ?? recent[0])?.id ?? null;
  },
}));

import { StudentFile } from '@/app/(staff)/mensajes/student-file';
import { studentFileOf } from '@/features/messaging/server/student-file.service';

const NOW = new Date('2026-12-06T15:00:00.000Z');
const file = {
  enrollment: {
    id: 'enr-1',
    cohortId: 'coh-1',
    cohortCode: 'BACH-2026-3',
    status: 'ACTIVE' as const,
    progress: { percent: 40 } as never,
  },
  more: 1,
  account: { status: 'OVERDUE' as const, pending: 180000, overdue: 90000 },
  route: null,
};
const render = async (value: Parameters<typeof StudentFile>[0]['file']) =>
  renderToStaticMarkup(
    await StudentFile({ name: 'Laura Gómez', href: '/personas/PER-0007', file: value })
  );

describe('StudentFile', () => {
  it('con matrícula y cartera: el avance, lo pendiente y lo vencido, y cada enlace a su página', async () => {
    const html = await render(file);
    expect(html).toContain('href="/personas/PER-0007"');
    expect(html).toContain('BACH-2026-3');
    expect(html).toContain('Activa');
    expect(html).toContain('data-percent="40"');
    expect(html).toContain('matrícula más');
    expect(html).toContain('href="/cohortes/coh-1/matriculas/enr-1"');
    expect(html).toContain('Con cuota vencida');
    expect(html).toContain('$180000');
    expect(html).toContain('$90000');
    expect(html).toContain('href="/cartera/enr-1"');
  });

  it('sin cartera (quien mira no cobra) no hay bloque ni enlace de cartera', async () => {
    const html = await render({ ...file, account: null });
    expect(html).toContain('BACH-2026-3');
    expect(html).not.toContain('Cartera');
    expect(html).not.toContain('/cartera/');
  });

  it('sin plan de pagos lo dice y no pinta cifras', async () => {
    const html = await render({ ...file, account: { status: 'NO_PLAN', pending: 0, overdue: 0 } });
    expect(html).toContain('Sin plan de pagos');
    expect(html).not.toContain('Pendiente');
  });

  it('la cohorte de la matrícula enlaza a ella solo si se le da a dónde (7/12)', async () => {
    expect(await render(file)).not.toContain('href="/cohortes/coh-1"');
    const html = renderToStaticMarkup(
      await StudentFile({
        name: 'Laura Gómez',
        href: null,
        cohortHref: '/cohortes/coh-1',
        file,
      })
    );
    expect(html).toMatch(/href="\/cohortes\/coh-1"[^>]*>BACH-2026-3</);
  });

  it('sin permiso para abrir personas, el nombre va sin enlace a su ficha (7/12)', async () => {
    const html = renderToStaticMarkup(await StudentFile({ name: 'Laura Gómez', href: null, file }));
    expect(html).toContain('Laura Gómez');
    expect(html).not.toContain('/personas/');
    expect(html).not.toContain('Abrir su ficha');
  });

  it('sin matrícula lo dice; si no se pudo leer, queda el nombre con su enlace', async () => {
    expect(await render({ enrollment: null, more: 0, account: null, route: null })).toContain(
      'No tiene matrícula.'
    );
    const bare = await render(null);
    expect(bare).toContain('Laura Gómez');
    expect(bare).not.toContain('Matrícula');
  });

  it('con su último grado aprobado dice por dónde empieza (17/12)', async () => {
    const route = { lastApprovedGrade: 9, startGrade: 10, components: 6 };
    expect(await render({ ...file, route })).toContain(
      'Aprobó 9.º: empieza en 10.º, 6 componentes'
    );
  });
});

describe('studentFileOf', () => {
  const enrollment = (id: string, status: string, daysAgo: number) => ({
    id,
    status,
    enrolledAt: new Date(NOW.getTime() - daysAgo * 86_400_000),
    cohortId: `coh-${id}`,
    cohort: { code: `COD-${id}` },
  });
  const BASE = { institutionId: 'inst-1', personId: 'p-7', now: NOW };

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnrollments.mockResolvedValue([
      enrollment('old', 'COMPLETED', 400),
      enrollment('new', 'ACTIVE', 30),
    ]);
    mockProgress.mockResolvedValue(new Map([['new', { percent: 40 }]]));
    mockAccount.mockResolvedValue({ status: 'CURRENT', summary: { pending: 90000, overdue: 0 } });
    mockPerson.mockResolvedValue({ lastApprovedGrade: null });
  });

  it('resume la matrícula activa más reciente, sin las de prueba, y cuenta las demás', async () => {
    const result = await studentFileOf({ ...BASE, withAccount: true });
    expect(mockEnrollments).toHaveBeenCalledWith(
      expect.objectContaining({ where: { studentId: 'p-7', isPreview: false } })
    );
    expect(result).toEqual({
      enrollment: {
        id: 'new',
        cohortId: 'coh-new',
        cohortCode: 'COD-new',
        status: 'ACTIVE',
        progress: { percent: 40 },
      },
      more: 1,
      account: { status: 'CURRENT', pending: 90000, overdue: 0 },
      route: null,
    });
    expect(mockAccount).toHaveBeenCalledWith({
      institutionId: 'inst-1',
      enrollmentId: 'new',
      now: NOW,
    });
  });

  it('sin `billing.manage` no consulta la cartera', async () => {
    const result = await studentFileOf({ ...BASE, withAccount: false });
    expect(mockAccount).not.toHaveBeenCalled();
    expect(result.account).toBeNull();
  });

  it('sin plan de pagos lo dice; sin matrículas no consulta nada más', async () => {
    mockAccount.mockResolvedValue({ status: null, summary: { pending: 0, overdue: 0 } });
    expect((await studentFileOf({ ...BASE, withAccount: true })).account?.status).toBe('NO_PLAN');

    mockEnrollments.mockResolvedValue([]);
    mockProgress.mockClear();
    expect(await studentFileOf({ ...BASE, withAccount: true })).toEqual({
      enrollment: null,
      more: 0,
      account: null,
      route: null,
    });
    expect(mockProgress).not.toHaveBeenCalled();
  });

  it('su ruta por el último grado aprobado, también sin matrícula (17/12)', async () => {
    mockPerson.mockResolvedValue({ lastApprovedGrade: 10 });
    mockEnrollments.mockResolvedValue([]);
    expect((await studentFileOf({ ...BASE, withAccount: false })).route).toEqual({
      lastApprovedGrade: 10,
      startGrade: 11,
      components: 4,
      fromComponent: 7,
    });
  });
});
