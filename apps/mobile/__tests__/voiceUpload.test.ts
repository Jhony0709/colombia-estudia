// La nota de voz sube sus bytes, no un FormData con `uri` que el fetch de Expo no admite (18/12).
import { readFileBytes } from '../src/files';
import { sendVoiceNote } from '../src/messages/api';
import { request } from '../src/api';

jest.mock('../src/api', () => ({ request: jest.fn(async () => ({ sent: true })) }));

class FakeXhr {
  static next: { status: 'ok' | 'empty' | 'error' } = { status: 'ok' };
  static opened: string | null = null;
  responseType = '';
  response: unknown = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  open(_method: string, url: string) {
    FakeXhr.opened = url;
  }
  send() {
    if (FakeXhr.next.status === 'error') return this.onerror?.();
    this.response = new Uint8Array(FakeXhr.next.status === 'ok' ? [7, 8, 9] : []).buffer;
    this.onload?.();
  }
}

beforeEach(() => {
  FakeXhr.next = { status: 'ok' };
  (globalThis as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = FakeXhr;
  jest.clearAllMocks();
});

describe('readFileBytes', () => {
  it('lee el archivo del teléfono como bytes', async () => {
    expect(Array.from(await readFileBytes('file:///cache/nota.m4a'))).toEqual([7, 8, 9]);
    expect(FakeXhr.opened).toBe('file:///cache/nota.m4a');
  });

  it('vacío o ilegible: falla', async () => {
    FakeXhr.next = { status: 'empty' };
    await expect(readFileBytes('file:///x')).rejects.toThrow('empty');
    FakeXhr.next = { status: 'error' };
    await expect(readFileBytes('file:///x')).rejects.toThrow('read');
  });
});

describe('sendVoiceNote', () => {
  it('manda los bytes como audio/mp4 a la ruta del chat', async () => {
    await sendVoiceNote('c-1', 'file:///cache/nota.m4a');
    expect(request).toHaveBeenCalledWith('/api/conversations/c-1/messages/audio', {
      method: 'POST',
      bytes: { data: new Uint8Array([7, 8, 9]), type: 'audio/mp4' },
    });
  });
});
