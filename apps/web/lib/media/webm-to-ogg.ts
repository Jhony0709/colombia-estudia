/**
 * Notas de voz (18/12): Chrome graba Opus en WebM y WhatsApp solo acepta Opus en Ogg. Se cambia
 * el contenedor sin recodificar (RFC 7845). Sin dependencias: lee solo lo que MediaRecorder escribe.
 */

const ID = {
  segment: 0x18538067,
  cluster: 0x1f43b675,
  tracks: 0x1654ae6b,
  trackEntry: 0xae,
  audio: 0xe1,
  blockGroup: 0xa0,
  trackNumber: 0xd7,
  codecId: 0x86,
  codecPrivate: 0x63a2,
  channels: 0x9f,
  simpleBlock: 0xa3,
  block: 0xa1,
} as const;

/** Se entra en ellos sin saltar su tamaño, que en una grabación en curso es «desconocido». */
const MASTERS = new Set<number>([
  ID.segment,
  ID.cluster,
  ID.tracks,
  ID.trackEntry,
  ID.audio,
  ID.blockGroup,
]);

function readVint(buf: Uint8Array, pos: number, keepMarker: boolean) {
  const first = buf[pos];
  if (first === undefined || first === 0) throw new Error('WebM no válido');
  let length = 1;
  while (!(first & (0x80 >> (length - 1)))) length++;
  if (pos + length > buf.length) throw new Error('WebM cortado');
  let value = keepMarker ? first : first & (0xff >> length);
  let allOnes = value === 0xff >> length;
  for (let i = 1; i < length; i++) {
    const byte = buf[pos + i]!;
    value = value * 256 + byte;
    if (byte !== 0xff) allOnes = false;
  }
  return { value, length, unknown: !keepMarker && allOnes };
}

const readUint = (buf: Uint8Array) => buf.reduce((n, byte) => n * 256 + byte, 0);

interface OpusTrack {
  number: number | null;
  head: Uint8Array | null;
  channels: number;
}

/** Los paquetes Opus de la pista y su `OpusHead`. */
export function readWebmOpus(input: Uint8Array): { head: Uint8Array; packets: Uint8Array[] } {
  const tracks: OpusTrack[] = [];
  let current: OpusTrack | null = null;
  const blocks: Array<{ track: number; data: Uint8Array }> = [];
  let pos = 0;
  while (pos < input.length) {
    const id = readVint(input, pos, true);
    const size = readVint(input, pos + id.length, false);
    const start = pos + id.length + size.length;
    if (MASTERS.has(id.value)) {
      if (id.value === ID.trackEntry) {
        current = { number: null, head: null, channels: 1 };
        tracks.push(current);
      }
      pos = start;
      continue;
    }
    if (size.unknown) throw new Error('WebM no válido');
    const end = start + size.value;
    if (end > input.length) break; // Lo último quedó a medias: se usa lo que llegó entero.
    const data = input.subarray(start, end);
    if (id.value === ID.trackNumber && current) current.number = readUint(data);
    else if (id.value === ID.codecId && current && new TextDecoder().decode(data) !== 'A_OPUS') {
      tracks.pop();
      current = null;
    } else if (id.value === ID.codecPrivate && current) current.head = data;
    else if (id.value === ID.channels && current) current.channels = readUint(data);
    else if (id.value === ID.simpleBlock || id.value === ID.block) {
      const track = readVint(data, 0, false);
      const flags = data[track.length + 2]!;
      if (flags & 0x06) throw new Error('WebM con lacing: no se admite');
      blocks.push({ track: track.value, data: data.subarray(track.length + 3) });
    }
    pos = end;
  }
  const opus = tracks.find((t) => t.number !== null);
  if (!opus) throw new Error('El audio no es Opus');
  const packets = blocks.filter((b) => b.track === opus.number).map((b) => b.data);
  if (packets.length === 0) throw new Error('La grabación está vacía');
  return { head: opus.head ?? opusHead(opus.channels), packets };
}

/** `OpusHead` mínimo si el WebM no lo trae: 48 kHz, sin pre-skip. */
function opusHead(channels: number): Uint8Array {
  const head = new Uint8Array(19);
  head.set(new TextEncoder().encode('OpusHead'));
  const view = new DataView(head.buffer);
  view.setUint8(8, 1);
  view.setUint8(9, channels);
  view.setUint32(12, 48_000, true);
  return head;
}

/** Muestras a 48 kHz de un paquete, por su TOC (RFC 6716 §3.1). */
export function packetSamples(packet: Uint8Array): number {
  const toc = packet[0];
  if (toc === undefined) return 0;
  const config = toc >> 3;
  let tenths: number; // décimas de milisegundo
  if (config < 12) tenths = [100, 200, 400, 600][config % 4]!;
  else if (config < 16) tenths = [100, 200][config % 2]!;
  else tenths = [25, 50, 100, 200][config % 4]!;
  const code = toc & 3;
  const frames = code === 0 ? 1 : code === 3 ? (packet[1] ?? 0) & 0x3f : 2;
  return (frames * tenths * 48) / 10;
}

const CRC = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    table[i] = r >>> 0;
  }
  return table;
})();

export function oggCrc(bytes: Uint8Array): number {
  let crc = 0;
  for (const byte of bytes) crc = ((crc << 8) ^ CRC[((crc >>> 24) ^ byte) & 0xff]!) >>> 0;
  return crc;
}

const SERIAL = 0x414c4241; // «ALBA»

function page(packets: Uint8Array[], flags: number, granule: number, sequence: number) {
  const lacing: number[] = [];
  for (const p of packets) {
    for (let n = p.length; ; n -= 255) {
      lacing.push(Math.min(n, 255));
      if (n < 255) break;
    }
  }
  const body = packets.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(27 + lacing.length + body);
  const view = new DataView(out.buffer);
  out.set([0x4f, 0x67, 0x67, 0x53]); // OggS
  view.setUint8(5, flags);
  view.setBigUint64(6, BigInt(granule), true);
  view.setUint32(14, SERIAL, true);
  view.setUint32(18, sequence, true);
  view.setUint8(26, lacing.length);
  out.set(lacing, 27);
  let at = 27 + lacing.length;
  for (const p of packets) {
    out.set(p, at);
    at += p.length;
  }
  view.setUint32(22, oggCrc(out), true);
  return out;
}

const segments = (p: Uint8Array) => Math.floor(p.length / 255) + 1;

/** WebM (Opus) → Ogg (Opus), con los mismos paquetes. */
export function webmToOgg(input: Uint8Array): Uint8Array<ArrayBuffer> {
  const { head, packets } = readWebmOpus(input);
  const vendor = new TextEncoder().encode('ALBA');
  const tags = new Uint8Array(8 + 4 + vendor.length + 4);
  tags.set(new TextEncoder().encode('OpusTags'));
  new DataView(tags.buffer).setUint32(8, vendor.length, true);
  tags.set(vendor, 12);

  const pages = [page([head], 0x02, 0, 0), page([tags], 0, 0, 1)];
  let granule = 0;
  let batch: Uint8Array[] = [];
  let used = 0;
  packets.forEach((packet, i) => {
    if (segments(packet) > 255) throw new Error('Paquete Opus demasiado grande');
    if (used + segments(packet) > 255) {
      pages.push(page(batch, 0, granule, pages.length));
      batch = [];
      used = 0;
    }
    batch.push(packet);
    used += segments(packet);
    granule += packetSamples(packet);
    if (i === packets.length - 1) pages.push(page(batch, 0x04, granule, pages.length));
  });

  const out = new Uint8Array(pages.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pages) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
