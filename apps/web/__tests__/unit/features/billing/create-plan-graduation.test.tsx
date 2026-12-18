/** @jest-environment jsdom */
/** Plan hasta el grado en `/cartera/[matrícula]` (18/12, Kris). */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreatePlan } from '@/app/(staff)/cartera/[enrollmentId]/billing-actions';

jest.setTimeout(15_000);

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
  useFormatter: () => ({
    number: (v: number) => String(v),
    dateTime: (d: Date) => d.toISOString().slice(0, 10),
  }),
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock('@/lib/a11y/announce', () => ({ useAnnounce: () => ({ announce: jest.fn() }) }));

const stages = Array.from({ length: 10 }, (_, i) => ({
  id: `cmmod00000000000000000${String(i + 1).padStart(3, '0')}`,
  name: `Componente ${i + 1}`,
  position: i + 1,
}));

// jsdom no hace scroll: el `Segmented` de Fluxus lo usa.
beforeAll(() => {
  Element.prototype.scrollTo = () => undefined;
});

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ data: {} }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

function typeDate(label: RegExp, value: string) {
  const field = screen.getByLabelText(label);
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
}

function setup() {
  render(
    <CreatePlan
      enrollmentId="enr-1"
      isMinor={false}
      partners={[]}
      prices={[]}
      suggestedPriceId={null}
      stages={stages}
    />
  );
}

it('sin fecha de grado no propone nada', () => {
  setup();
  expect(screen.queryByText(/^graduation\.fits/)).toBeNull();
});

it('grado en julio con cuotas mensuales: 7 cuotas y los 10 componentes repartidos', async () => {
  setup();
  typeDate(/firstDueOn/, '15/01/2027');
  typeDate(/graduation\.label/, '15/07/2027');

  expect(screen.getByText('graduation.fits 2027-07-15 7 13 26')).toBeInTheDocument();
  expect(screen.getByText('graduation.last 2027-07-15')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'graduation.apply 7' }));
  expect(screen.getByLabelText(/^count/)).toHaveValue(7);

  await userEvent.type(screen.getByLabelText(/^total/), '700000');
  await userEvent.click(screen.getByRole('button', { name: 'create' }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  const body = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(body.installments).toBe(7);
  expect(body.unlocks.map((ids: string[]) => ids.length)).toEqual([2, 2, 2, 1, 1, 1, 1]);
  expect(body.unlocks.flat()).toEqual(stages.map((s) => s.id));
});

it('con tiempo de sobra, una cuota por componente', async () => {
  setup();
  typeDate(/firstDueOn/, '15/01/2027');
  typeDate(/graduation\.label/, '15/10/2027');
  fireEvent.change(screen.getByLabelText(/^periodicity/), { target: { value: 'BIWEEKLY' } });

  await userEvent.click(screen.getByRole('button', { name: 'graduation.apply 10' }));
  expect(screen.getByLabelText(/^count/)).toHaveValue(10);
  expect(screen.getAllByText(/^opens Componente \d+$/)).toHaveLength(10);
});

it('si la primera cuota vence después del grado, lo dice', () => {
  setup();
  typeDate(/firstDueOn/, '01/08/2027');
  typeDate(/graduation\.label/, '15/07/2027');
  expect(screen.getByText('graduation.none')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /graduation\.apply/ })).toBeNull();
});
