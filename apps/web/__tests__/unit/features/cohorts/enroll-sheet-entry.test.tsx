/** @jest-environment jsdom */
/** La hoja de matrícula propone la entrada por el último grado aprobado (17/12). */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EnrollSheet } from '@/app/(staff)/cohortes/[cohortId]/enrollment-actions';

jest.setTimeout(20_000);

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const modules = Array.from({ length: 10 }, (_, i) => ({
  id: `m-${i + 1}`,
  name: `Componente ${i + 1}`,
  position: i + 1,
  grade: null,
}));
const preview = (fromComponent: number | null) => ({
  person: {
    id: 'p-1',
    code: 'PER-0001',
    name: 'Ana Pérez',
    hasBirthDate: true,
    isMinor: false,
    guardianName: null,
  },
  alreadyEnrolled: false,
  activeElsewhere: [],
  accessUntil: '2027-10-01',
  warning: null,
  blockers: [],
  suggestedEntry:
    fromComponent === null
      ? null
      : { lastApprovedGrade: 9, startGrade: 10, components: 6, fromComponent },
});

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});
const answer = (data: unknown) =>
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ data }) });

it('propone la entrada, la cambia con otra persona y respeta la elegida a mano', async () => {
  const user = userEvent.setup();
  render(<EnrollSheet cohortId="c-1" disabled={false} modules={modules} />);
  await user.click(screen.getByRole('button', { name: 'sheet.open' }));
  const handle = screen.getByRole('textbox', { name: /personHandle/ });
  const check = async (who: string) => {
    await user.clear(handle);
    await user.type(handle, who);
    await user.click(screen.getByRole('button', { name: 'sheet.check' }));
    await screen.findByText('sheet.entry');
  };
  const entry = () => screen.getByRole('combobox', { name: /startsAt/ }) as HTMLSelectElement;

  answer(preview(5));
  await check('ana@x.co');
  expect(entry().value).toBe('5');

  // Otra persona en el mismo campo: su propuesta reemplaza a la anterior.
  answer(preview(7));
  await check('luis@x.co');
  expect(entry().value).toBe('7');

  // La elegida a mano se queda.
  await user.selectOptions(entry(), '3');
  answer(preview(5));
  await check('eva@x.co');
  expect(entry().value).toBe('3');
});
