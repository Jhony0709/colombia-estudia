import { fetch as expoFetch } from 'expo/fetch';
import { ImageManipulator } from 'expo-image-manipulator';
import { PDFDocument } from 'pdf-lib';
import { request } from '../src/api';
import { check, prepare, send, upload } from '../src/learn/submit';

jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), request: jest.fn() }));
jest.mock('pdf-lib', () => {
  const page = { drawImage: jest.fn() };
  const doc = {
    embedJpg: jest.fn(async () => ({ width: 1000, height: 1400 })),
    addPage: jest.fn(() => page),
    save: jest.fn(async () => new Uint8Array([37, 80, 68, 70])),
  };
  return { PDFDocument: { create: jest.fn(async () => doc) } };
});
const call = request as jest.MockedFunction<typeof request>;
const photo = (n: number, width = 4000, height = 3000) =>
  ({ kind: 'photo', uri: `file:///p${n}.jpg`, width, height }) as const;

afterEach(() => jest.clearAllMocks());

describe('prepare', () => {
  it('turns one photo into a JPEG of 2000 px at most', async () => {
    const file = await prepare([photo(1)]);
    expect(file).toEqual({ kind: 'bytes', bytes: new Uint8Array([0]), mimeType: 'image/jpeg' });
    const context = (ImageManipulator.manipulate as jest.Mock).mock.results[0]!.value;
    expect(context.resize).toHaveBeenCalledWith({ width: 2000 });
  });

  it('leaves a small photo at its size', async () => {
    await prepare([photo(1, 800, 600)]);
    const context = (ImageManipulator.manipulate as jest.Mock).mock.results[0]!.value;
    expect(context.resize).not.toHaveBeenCalled();
  });

  it('joins several photos in a PDF, one page each', async () => {
    const file = await prepare([photo(1), photo(2), photo(3)]);
    expect(file).toMatchObject({ kind: 'bytes', mimeType: 'application/pdf' });
    const doc = await (PDFDocument.create as jest.Mock).mock.results[0]!.value;
    expect(doc.addPage).toHaveBeenCalledTimes(3);
  });

  it('sends a PDF as it is', async () => {
    const pdf = { kind: 'pdf', uri: 'file:///h.pdf', name: 'h.pdf', size: 10 } as const;
    expect(await prepare([pdf])).toEqual({ ...pdf, kind: 'file', mimeType: 'application/pdf' });
  });
});

describe('upload', () => {
  it('asks for a place, uploads the bytes and confirms', async () => {
    call
      .mockResolvedValueOnce({ mediaAssetId: 'm-1', signedUrl: 'https://s/u' })
      .mockResolvedValueOnce({});
    const id = await upload({ kind: 'bytes', bytes: new Uint8Array(3), mimeType: 'image/jpeg' });
    expect(id).toBe('m-1');
    expect(call).toHaveBeenNthCalledWith(1, '/api/media/upload', {
      method: 'POST',
      body: { kind: 'SUBMISSION', mimeType: 'image/jpeg', sizeBytes: 3 },
    });
    expect(expoFetch).toHaveBeenCalledWith(
      'https://s/u',
      expect.objectContaining({ method: 'PUT' })
    );
    expect(call).toHaveBeenNthCalledWith(2, '/api/media/m-1/confirm', { method: 'POST', body: {} });
  });

  it('does not confirm what did not upload', async () => {
    call.mockResolvedValueOnce({ mediaAssetId: 'm-1', signedUrl: 'https://s/u' });
    (expoFetch as jest.Mock).mockResolvedValueOnce({ ok: false });
    await expect(
      upload({ kind: 'bytes', bytes: new Uint8Array(3), mimeType: 'image/jpeg' })
    ).rejects.toThrow('upload');
    expect(call).toHaveBeenCalledTimes(1);
  });
});

describe('the submission', () => {
  it('checks first without saving, then sends', async () => {
    call.mockResolvedValue({});
    await check('a-1', { answers: ['4'] }, true);
    expect(call).toHaveBeenCalledWith('/api/learn/lessons/a-1/submission', {
      method: 'POST',
      body: { answers: ['4'], dryRun: true, withFile: true },
    });
    await send('a-1', { answers: ['4'] }, 'm-1');
    expect(call).toHaveBeenLastCalledWith('/api/learn/lessons/a-1/submission', {
      method: 'POST',
      body: { answers: ['4'], fileAssetId: 'm-1' },
    });
  });
});
