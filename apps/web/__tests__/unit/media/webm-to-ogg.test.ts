/** @jest-environment node */
/** Notas de voz (18/12): el WebM que graba Chrome pasa a Ogg sin recodificar. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { oggCrc, packetSamples, readWebmOpus, webmToOgg } from '@/lib/media/webm-to-ogg';

// 1,2 s de un tono, grabado con MediaRecorder de Chromium (`audio/webm;codecs=opus`, trozos de 250 ms).
const webm = new Uint8Array(readFileSync(join(__dirname, 'fixtures/tono-1200ms.webm')));

interface Page {
  flags: number;
  granule: number;
  sequence: number;
  body: Uint8Array;
  crcOk: boolean;
}

function pagesOf(ogg: Uint8Array): Page[] {
  const pages: Page[] = [];
  let at = 0;
  while (at < ogg.length) {
    const view = new DataView(ogg.buffer, ogg.byteOffset + at);
    expect(new TextDecoder().decode(ogg.subarray(at, at + 4))).toBe('OggS');
    const count = view.getUint8(26);
    const lacing = ogg.subarray(at + 27, at + 27 + count);
    const size = 27 + count + lacing.reduce((n, l) => n + l, 0);
    const raw = ogg.slice(at, at + size);
    const crc = new DataView(raw.buffer).getUint32(22, true);
    raw.fill(0, 22, 26);
    pages.push({
      flags: view.getUint8(5),
      granule: Number(view.getBigUint64(6, true)),
      sequence: view.getUint32(18, true),
      body: ogg.subarray(at + 27 + count, at + size),
      crcOk: oggCrc(raw) === crc,
    });
    at += size;
  }
  return pages;
}

describe('webmToOgg', () => {
  it('cabecera, etiquetas y audio en páginas válidas', () => {
    const pages = pagesOf(webmToOgg(webm));
    const text = (b: Uint8Array) => new TextDecoder().decode(b.subarray(0, 8));

    expect(text(pages[0]!.body)).toBe('OpusHead');
    expect(pages[0]!.flags).toBe(0x02);
    expect(text(pages[1]!.body)).toBe('OpusTags');
    expect(pages.at(-1)!.flags).toBe(0x04);
    expect(pages.map((p) => p.sequence)).toEqual(pages.map((_, i) => i));
    expect(pages.every((p) => p.crcOk)).toBe(true);
  });

  it('la duración sale de los paquetes: 1,2 s a 48 kHz', () => {
    const { head, packets } = readWebmOpus(webm);
    const preSkip = new DataView(head.buffer, head.byteOffset).getUint16(10, true);
    const last = pagesOf(webmToOgg(webm)).at(-1)!;

    expect(last.granule).toBe(packets.reduce((n, p) => n + packetSamples(p), 0));
    expect(last.granule - preSkip).toBe(57_600);
  });

  it('una grabación cortada usa lo que llegó entero', () => {
    const cut = webm.subarray(0, webm.length - 40);
    expect(readWebmOpus(cut).packets.length).toBe(readWebmOpus(webm).packets.length - 1);
  });

  it('lo que no es WebM con Opus no pasa', () => {
    expect(() => webmToOgg(new TextEncoder().encode('OggS no es webm'))).toThrow();
    expect(() => webmToOgg(new Uint8Array(0))).toThrow();
  });
});

describe('packetSamples', () => {
  it('lee el tamaño y el número de tramas del TOC', () => {
    // CELT banda completa, 20 ms, una trama.
    expect(packetSamples(new Uint8Array([0xf8]))).toBe(960);
    // SILK banda estrecha, 60 ms, una trama.
    expect(packetSamples(new Uint8Array([0x18]))).toBe(2880);
    // CELT 20 ms, código 3 con tres tramas.
    expect(packetSamples(new Uint8Array([0xfb, 0x03]))).toBe(2880);
    // Híbrido 10 ms, dos tramas.
    expect(packetSamples(new Uint8Array([0x61]))).toBe(960);
  });
});
