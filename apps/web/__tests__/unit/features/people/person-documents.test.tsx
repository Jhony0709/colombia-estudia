/** @jest-environment jsdom */
/** «Mis documentos» (14/12): subir es pedir sitio, subir a Storage y guardarlo en la ficha. */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PersonDocuments } from '@/features/people/components/person-documents';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock('@/components/organisms/toaster', () => ({ useToast: () => ({ toast: jest.fn() }) }));

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

it('sube en tres pasos con el nombre del archivo y el tipo elegido', async () => {
  fetchMock
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: { mediaAssetId: 'm-1', signedUrl: 'https://storage/put' } }),
    })
    .mockResolvedValueOnce({ ok: true })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ data: {} }) });
  render(<PersonDocuments personId="per-1" documents={[]} audience="self" />);
  expect(screen.getByText('empty.self')).toBeInTheDocument();

  const file = new File(['%PDF-1.4'], 'notas 2019.pdf', { type: 'application/pdf' });
  await userEvent.upload(screen.getByLabelText('file'), file);
  expect(screen.getByLabelText(/name/)).toHaveValue('notas 2019');
  await userEvent.click(screen.getByRole('button', { name: 'upload' }));

  expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
    '/api/documents/upload',
    'https://storage/put',
    '/api/documents',
  ]);
  expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
    personId: 'per-1',
    mediaAssetId: 'm-1',
    kind: 'GRADE_CERTIFICATE',
    name: 'notas 2019',
  });
});

it('cada documento abre en otra pestaña y se borra con confirmación', async () => {
  render(
    <PersonDocuments
      personId="per-1"
      audience="team"
      documents={[
        {
          id: 'd-1',
          kind: 'DIPLOMA',
          name: 'Diploma',
          createdAt: '2026-12-14T00:00:00.000Z',
          createdLabel: '14 dic 2026',
          uploadedBy: 'Marta Gil',
          mimeType: 'application/pdf',
        },
      ]}
    />
  );
  expect(screen.getByRole('link', { name: /Diploma/ })).toHaveAttribute(
    'href',
    '/api/documents/d-1'
  );
  expect(screen.getByText(/uploadedBy Marta Gil/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'deleteLabel Diploma' }));
  expect(screen.getByText('deleteConfirm')).toBeInTheDocument();
});

it('el acudiente solo los ve: sin subir ni borrar (15/12)', () => {
  render(
    <PersonDocuments
      personId="per-1"
      audience="ward"
      documents={[
        {
          id: 'd-1',
          kind: 'DIPLOMA',
          name: 'Diploma',
          createdAt: '2026-12-14T00:00:00.000Z',
          createdLabel: '14 dic 2026',
          uploadedBy: null,
          mimeType: 'application/pdf',
        },
      ]}
    />
  );
  expect(screen.getByRole('link', { name: /Diploma/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /deleteLabel/ })).toBeNull();
  expect(screen.queryByRole('form')).toBeNull();
  expect(screen.queryByLabelText('file')).toBeNull();
});
