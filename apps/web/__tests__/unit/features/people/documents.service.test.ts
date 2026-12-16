/** @jest-environment node */
/** «Mis documentos» (14/12). SSOT: features/people/server/documents.service.ts. */

const tx = { personDocument: { delete: jest.fn() }, auditLog: { create: jest.fn() } };
const db = {
  person: { findFirst: jest.fn() },
  personDocument: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
  },
  mediaAsset: { delete: jest.fn() },
  auditLog: { create: jest.fn() },
  $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
};
const mockRequestUpload = jest.fn();
const mockConfirmUpload = jest.fn();
const mockRemoveObject = jest.fn();
const mockRemoveObjects = jest.fn();

jest.mock('server-only', () => ({}));
jest.mock('@/lib/db/tenant', () => ({ createTenantClient: () => db }));
jest.mock('@/lib/observability/logger', () => ({ logger: { warn: jest.fn() } }));
jest.mock('@/lib/media/storage', () => ({
  createReadUrl: jest.fn(async () => 'https://signed'),
  removeObject: (...a: unknown[]) => mockRemoveObject(...a),
  removeObjects: (...a: unknown[]) => mockRemoveObjects(...a),
}));
jest.mock('@/features/content/server/media.service', () => ({
  requestUpload: (...a: unknown[]) => mockRequestUpload(...a),
  confirmUpload: (...a: unknown[]) => mockConfirmUpload(...a),
}));

import {
  addPersonDocument,
  deletePersonDocument,
  listPersonDocuments,
  removePersonDocumentFiles,
  startDocumentUpload,
} from '@/features/people/server/documents.service';

const BASE = { institutionId: 'inst-1', actorId: 'per-1', personId: 'per-1' };

beforeEach(() => {
  jest.clearAllMocks();
  db.person.findFirst.mockResolvedValue({ id: 'per-1' });
  db.personDocument.count.mockResolvedValue(0);
});

describe('startDocumentUpload', () => {
  it('pide la subida como documento de persona', async () => {
    mockRequestUpload.mockResolvedValue({ mediaAssetId: 'm-1' });
    await startDocumentUpload({ ...BASE, mimeType: 'application/pdf', sizeBytes: 1000 });
    expect(mockRequestUpload).toHaveBeenCalledWith({
      institutionId: 'inst-1',
      actorId: 'per-1',
      kind: 'PERSON_DOCUMENT',
      mimeType: 'application/pdf',
      sizeBytes: 1000,
    });
  });

  it('una persona anonimizada o de otra institución es 404; con 30 documentos, CONFLICT', async () => {
    db.person.findFirst.mockResolvedValueOnce(null);
    await expect(
      startDocumentUpload({ ...BASE, mimeType: 'application/pdf', sizeBytes: 1 })
    ).rejects.toThrow('Not found');
    db.personDocument.count.mockResolvedValue(30);
    await expect(
      startDocumentUpload({ ...BASE, mimeType: 'application/pdf', sizeBytes: 1 })
    ).rejects.toThrow('borra alguno');
    expect(mockRequestUpload).not.toHaveBeenCalled();
  });
});

it('addPersonDocument confirma lo subido por quien lo subió antes de guardarlo', async () => {
  const order: string[] = [];
  mockConfirmUpload.mockImplementation(async () => void order.push('confirm'));
  db.personDocument.create.mockImplementation(async () => {
    order.push('create');
    return {
      id: 'd-1',
      createdAt: new Date(),
      uploadedBy: { givenName: 'Marta', familyName: 'Gil' },
      mediaAsset: { mimeType: 'application/pdf' },
    };
  });
  const doc = await addPersonDocument({
    ...BASE,
    actorId: 'staff-1',
    mediaAssetId: 'm-1',
    kind: 'DIPLOMA',
    name: 'Diploma',
  });
  expect(mockConfirmUpload).toHaveBeenCalledWith({
    institutionId: 'inst-1',
    actorId: 'staff-1',
    mediaAssetId: 'm-1',
    onlyOwn: true,
  });
  expect(order).toEqual(['confirm', 'create']);
  expect(doc.uploadedBy).toBe('Marta Gil');
});

it('listPersonDocuments dice quién lo subió si no fue la persona', async () => {
  db.personDocument.findMany.mockResolvedValue([
    {
      id: 'a',
      kind: 'OTHER',
      name: 'A',
      createdAt: new Date(),
      uploadedById: 'per-1',
      uploadedBy: { givenName: 'Ana', familyName: 'Ruiz' },
      mediaAsset: { mimeType: null },
    },
    {
      id: 'b',
      kind: 'OTHER',
      name: 'B',
      createdAt: new Date(),
      uploadedById: 'staff-1',
      uploadedBy: { givenName: 'Marta', familyName: 'Gil' },
      mediaAsset: { mimeType: null },
    },
  ]);
  const rows = await listPersonDocuments({ institutionId: 'inst-1', personId: 'per-1' });
  expect(rows.map((r) => r.uploadedBy)).toEqual([null, 'Marta Gil']);
});

it('deletePersonDocument borra la fila, el archivo y su medio enseguida', async () => {
  db.personDocument.findFirst.mockResolvedValue({
    id: 'd-1',
    personId: 'per-1',
    name: 'Diploma',
    mediaAssetId: 'm-1',
    mediaAsset: {
      providerRef: 'institutions/inst-1/document/m-1.pdf',
      mimeType: 'application/pdf',
    },
  });
  await deletePersonDocument({ institutionId: 'inst-1', actorId: 'per-1', documentId: 'd-1' });
  expect(tx.personDocument.delete).toHaveBeenCalledWith({ where: { id: 'd-1' } });
  expect(mockRemoveObject).toHaveBeenCalledWith('institutions/inst-1/document/m-1.pdf');
  expect(db.mediaAsset.delete).toHaveBeenCalledWith({ where: { id: 'm-1' } });
});

it('removePersonDocumentFiles quita todos los archivos y devuelve sus medios', async () => {
  db.personDocument.findMany.mockResolvedValue([
    { mediaAssetId: 'm-1', mediaAsset: { providerRef: 'p1' } },
    { mediaAssetId: 'm-2', mediaAsset: { providerRef: 'p2' } },
  ]);
  await expect(removePersonDocumentFiles('inst-1', 'per-1')).resolves.toEqual(['m-1', 'm-2']);
  expect(mockRemoveObjects).toHaveBeenCalledWith(['p1', 'p2']);
});
