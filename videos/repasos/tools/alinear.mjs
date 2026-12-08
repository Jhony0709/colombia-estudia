// Subtítulos, palabras y WebVTT a partir de la alineación de ElevenLabs (repasos y YouTube).
import { execFileSync } from 'node:child_process';

export const FPS = 30;
const MAX_CHARS = 52;

export const sentences = (t) => t.split(/(?<=[.:;?!])\s+/).filter(Boolean);

export function duration(file) {
  const out = execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'csv=p=0',
    file,
  ]);
  return Number(out.toString().trim());
}

// Momento (s) en que empieza y termina cada frase de `voz`, con la alineación de ElevenLabs.
export function sentenceTimes(voz, alignment, total) {
  const parts = sentences(voz);
  if (!alignment) {
    const n = parts.reduce((a, s) => a + s.length, 0);
    let acc = 0;
    return parts.map((s) => {
      const from = (acc / n) * total;
      acc += s.length;
      return { from, to: (acc / n) * total };
    });
  }
  const text = alignment.characters.join('');
  const starts = alignment.character_start_times_seconds;
  const ends = alignment.character_end_times_seconds;
  let cursor = 0;
  return parts.map((s) => {
    const i = Math.max(text.indexOf(s, cursor), cursor);
    const j = Math.min(i + s.length - 1, ends.length - 1);
    cursor = j + 1;
    return { from: starts[i] ?? 0, to: ends[j] ?? total };
  });
}

// Trozos de subtítulo de `texto`, repartidos dentro de cada frase por longitud.
export function chunks(texto, voz, alignment, total, max = MAX_CHARS) {
  const shown = sentences(texto);
  const times = sentenceTimes(voz, alignment, total);
  if (shown.length !== times.length)
    throw new Error(`texto y voz no tienen las mismas frases: «${texto.slice(0, 40)}…»`);
  const out = [];
  shown.forEach((s, k) => {
    const words = s.split(' ');
    const parts = Math.ceil(s.length / max);
    const per = Math.ceil(words.length / parts);
    const pieces = [];
    for (let i = 0; i < words.length; i += per) pieces.push(words.slice(i, i + per).join(' '));
    const { from, to } = times[k];
    const n = pieces.reduce((a, p) => a + p.length, 0);
    let acc = 0;
    for (const p of pieces) {
      const a = from + ((to - from) * acc) / n;
      acc += p.length;
      out.push({
        text: p,
        from: Math.round(a * FPS),
        to: Math.round((from + ((to - from) * acc) / n) * FPS),
      });
    }
  });
  return out;
}

// Frame (desde el inicio de la voz) en que empieza cada palabra de `voz`.
export function words(voz, alignment, total) {
  const starts = alignment?.character_start_times_seconds;
  return [...voz.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({
    w: m[0].toLowerCase(),
    f: Math.round((starts ? (starts[m.index] ?? total) : (m.index / voz.length) * total) * FPS),
  }));
}

// Subtítulos WebVTT del video completo (para Vimeo y el recurso del tema).
export function vtt(scenes) {
  const stamp = (f) => {
    const ms = Math.round((f / FPS) * 1000);
    const h = String(Math.floor(ms / 3600000)).padStart(2, '0');
    const m = String(Math.floor(ms / 60000) % 60).padStart(2, '0');
    const sec = String(Math.floor(ms / 1000) % 60).padStart(2, '0');
    return `${h}:${m}:${sec}.${String(ms % 1000).padStart(3, '0')}`;
  };
  const cues = [];
  let offset = 0;
  for (const s of scenes) {
    for (const c of s.chunks)
      cues.push(
        `${stamp(offset + s.lead + c.from)} --> ${stamp(offset + s.lead + c.to)}\n${c.text}`
      );
    offset += s.frames;
  }
  return `WEBVTT\n\n${cues.join('\n\n')}\n`;
}
