// Tiempos de cada escena a partir de las voces en public/voz/<tema>/<voz>/ → src/timings/.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { FPS, chunks, duration, vtt, words } from './alinear.mjs';
import { temas } from './temas.mjs';

const LEAD = 10; // frames antes de que empiece la voz
const TAIL = 18; // frames después
const LAST_TAIL = 150; // el cierre de marca necesita más aire

mkdirSync('out', { recursive: true });
const ready = [];
for (const guion of temas()) {
  const base = `public/voz/${guion.tema}`;
  const voices = existsSync(base) ? readdirSync(base).filter((d) => !d.startsWith('.')) : [];
  for (const voice of voices) {
    const dir = `${base}/${voice}`;
    const escenas = [];
    for (const [n, s] of guion.escenas.entries()) {
      const ext = ['mp3', 'wav'].find((e) => existsSync(`${dir}/${s.id}.${e}`));
      if (!ext) break;
      const alignFile = `${dir}/${s.id}.json`;
      const alignment = existsSync(alignFile) ? JSON.parse(readFileSync(alignFile, 'utf8')) : null;
      // Con alineación no hace falta ffprobe: la voz termina con su última letra.
      const seconds = alignment
        ? alignment.character_end_times_seconds.at(-1) + 0.15
        : duration(`${dir}/${s.id}.${ext}`);
      const voiceFrames = Math.round(seconds * FPS);
      const tail = n === guion.escenas.length - 1 ? LAST_TAIL : TAIL;
      escenas.push({
        ...s,
        audio: `voz/${guion.tema}/${voice}/${s.id}.${ext}`,
        lead: LEAD,
        voiceFrames,
        frames: LEAD + voiceFrames + tail,
        chunks: chunks(s.texto, s.voz, alignment, seconds),
        words: words(s.voz, alignment, seconds),
      });
    }
    if (escenas.length !== guion.escenas.length) {
      console.log(
        `${guion.tema}/${voice}: faltan voces (${escenas.length}/${guion.escenas.length}), se omite`
      );
      continue;
    }
    const key = `${guion.tema}--${voice}`;
    const { escenas: _, ...meta } = guion;
    writeFileSync(`src/timings/${key}.json`, JSON.stringify({ ...meta, escenas }, null, 1));
    writeFileSync(`out/repaso-${guion.tema}-${voice}.vtt`, vtt(escenas));
    ready.push(key);
    const total = escenas.reduce((a, s) => a + s.frames, 0) / FPS;
    console.log(`${key}: ${total.toFixed(1)} s`);
  }
}

const lines = ready.map((k, i) => `import t${i} from './${k}.json';`);
lines.push('', 'export const TIMINGS = {', ...ready.map((k, i) => `  '${k}': t${i},`), '};', '');
writeFileSync('src/timings/index.ts', lines.join('\n'));
