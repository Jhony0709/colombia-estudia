/**
 * La sección «Trámites» de `/solicitudes` (14/12): los pagados primero y qué se puede hacer.
 * SSOT: app/(staff)/solicitudes/service-requests-section.tsx.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import type { StaffServiceRow } from '@/features/requests/server/service-requests.service';

jest.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
  getFormatter: async () => ({
    number: (n: number) => `$${n}`,
    dateTime: (d: Date) => d.toISOString().slice(0, 10),
  }),
}));
jest.mock('@/app/(staff)/solicitudes/service-request-actions', () => ({
  ServiceRequestActions: (p: { code: string; status: string; payable: boolean }) => (
    <i data-actions={`${p.code}:${p.status}:${p.payable}`} />
  ),
}));
jest.mock('@/components/molecules/data-table', () => ({
  DataTable: ({ rows }: { rows: StaffServiceRow[] }) => (
    <table>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} data-code={r.code} />
        ))}
      </tbody>
    </table>
  ),
}));

import { ServiceRequestsSection } from '@/app/(staff)/solicitudes/service-requests-section';

const NOW = new Date('2026-12-14T15:00:00.000Z');
const row = (over: Partial<StaffServiceRow>): StaffServiceRow => ({
  id: 'x',
  code: 'SOL-0001',
  kind: 'STUDY_CERTIFICATE',
  status: 'AWAITING_PAYMENT',
  amount: 11_000,
  details: { documentPlace: 'Cali', reason: 'Trabajo' },
  payable: true,
  pending: 11_000,
  expiresAt: '2026-12-16T15:00:00.000Z',
  createdAt: '2026-12-01T15:00:00.000Z',
  paidAt: null,
  deliveredAt: null,
  cancelledAt: null,
  cancelReason: null,
  person: { code: 'PER-0001', name: 'Laura Gómez' },
  enrollmentId: 'e1',
  ...over,
});
const html = async (rows: StaffServiceRow[], canCharge = true) =>
  renderToStaticMarkup(
    await ServiceRequestsSection({
      rows,
      closed: false,
      personHref: (code) => `/personas/${code}`,
      canCharge,
      now: NOW,
    })
  );

it('los pagados primero; cada uno con su plazo, sus acciones y, a quien cobra, su cartera', async () => {
  const out = await html([
    row({ id: 'a', code: 'SOL-0001' }),
    row({ id: 'b', code: 'SOL-0002', kind: 'GRADUATION', status: 'PAID', amount: 350_000 }),
  ]);
  expect(out.indexOf('data-code="SOL-0002"')).toBeLessThan(out.indexOf('data-code="SOL-0001"'));
  expect(out).toContain('expires 2026-12-16 2');
  expect(out).toContain('Cali · Trabajo');
  expect(out).toContain('data-actions="SOL-0001:AWAITING_PAYMENT:true"');
  expect(out).toContain('href="/cartera/e1"');
  expect(await html([row({})], false)).not.toContain('/cartera/e1');
});

it('sin trámites, el estado vacío', async () => {
  expect(await html([])).toContain('empty');
});
