// Tiempos de los videos de YouTube: youtube/guiones/<serie>/<id>.json → src/yt/timings/.
// Con la voz de ElevenLabs en public/voz/<tema>/<voz>/; sin ella, un borrador mudo con tiempos estimados.
// Uso: node tools/youtube.mjs [--voz=<voiceId>]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { FPS, chunks, duration, vtt, words } from './alinear.mjs';
import { temas } from './temas.mjs';

const VOICE = process.argv.find((a) => a.startsWith('--voz='))?.slice(6) ?? 'JcWDFG8DiES2OzGhZJUJ';
const LEAD = 8;
const TAIL = 12;
const LAST_TAIL = 240; // el cierre deja 8 s para la pantalla final de YouTube
const CPS = 15; // letras por segundo del borrador mudo

// Si el texto es igual a la voz, cada palabra del subtítulo lleva la hora en que suena.
function conPalabras(trozos, s, ws) {
  if (s.texto !== s.voz) return trozos;
  let k = 0;
  return trozos.map((c) => ({
    ...c,
    ws: c.text.split(' ').map((t) => {
      const n = (t.match(/[\p{L}\p{N}]+/gu) ?? []).length;
      const f = ws[Math.min(k, ws.length - 1)]?.f ?? c.from;
      k += n;
      return f;
    }),
  }));
}

// Capítulos de YouTube: desde 0:00, de 10 s o más; una escena más corta se une a la siguiente.
function capitulos(escenas) {
  const out = [];
  let from = 0;
  for (const e of escenas.filter((x) => x.en !== 'v')) {
    const last = out.at(-1);
    if (last && last.frames < 10 * FPS) {
      last.frames += e.frames;
      // La portada toma el nombre de lo que sigue; si no, se queda el primero.
      if (last.at === 0 && last.solo) last.titulo = e.capitulo;
      last.solo = false;
    } else out.push({ at: from, frames: e.frames, titulo: e.capitulo, solo: true });
    from += e.frames;
  }
  if (out.length > 1 && out.at(-1).frames < 10 * FPS) {
    out.at(-1).frames += out.pop().frames;
  }
  const mmss = (f) =>
    `${Math.floor(f / FPS / 60)}:${String(Math.floor(f / FPS) % 60).padStart(2, '0')}`;
  return out.length >= 3 ? out.map((c) => `${mmss(c.at)} ${c.titulo}`).join('\n') : null;
}

// Título, descripción, capítulos y etiquetas del video y de su Short, listos para YouTube Studio.
function textos(guion, escenas) {
  const url = (medio) =>
    `https://albafuturoeducativo.com${guion.pagina ?? '/'}?utm_source=youtube&utm_medium=${medio}&utm_campaign=${guion.id}`;
  const caps = capitulos(escenas);
  const tags = '#bachillerato #bachilleratoporciclos #ALBAFuturoEducativo';
  const primera = guion.descripcion.split('\n')[0];
  return (
    [
      `TÍTULO\n${guion.titulo}`,
      `DESCRIPCIÓN\n${guion.descripcion}\n\nConoce tu ruta y escríbenos por WhatsApp: ${url('video')}${caps ? `\n\nCapítulos\n${caps}` : ''}\n\n${tags}`,
      `ETIQUETAS\n${(guion.etiquetas ?? []).join(', ')}`,
      `SHORT: TÍTULO\n${guion.short ?? guion.titulo}`,
      `SHORT: DESCRIPCIÓN\n${primera}\n\nConoce tu ruta: ${url('short')}\n\n${tags}`,
    ].join('\n\n') + '\n'
  );
}

mkdirSync('out/youtube', { recursive: true });
const ready = [];
for (const guion of temas([], 'youtube/guiones')) {
  const dir = `public/voz/${guion.tema}/${VOICE}`;
  const escenas = [];
  let mudo = false;
  for (const [n, s] of guion.escenas.entries()) {
    const mp3 = `${dir}/${s.id}.mp3`;
    const alignFile = `${dir}/${s.id}.json`;
    const alignment = existsSync(alignFile) ? JSON.parse(readFileSync(alignFile, 'utf8')) : null;
    // Una voz grabada para otro texto no se reutiliza en silencio.
    if (alignment && alignment.characters.join('') !== s.voz)
      throw new Error(`${guion.id}/${s.id}: la voz grabada no dice lo mismo que el guion`);
    const audio = existsSync(mp3) ? `voz/${guion.tema}/${VOICE}/${s.id}.mp3` : null;
    if (!audio) mudo = true;
    const seconds = alignment
      ? alignment.character_end_times_seconds.at(-1) + 0.15
      : audio
        ? duration(`public/${audio}`)
        : s.voz.length / CPS + 0.4;
    const voiceFrames = Math.round(seconds * FPS);
    const tail = n === guion.escenas.length - 1 ? LAST_TAIL : TAIL;
    const ws = words(s.voz, alignment, seconds);
    escenas.push({
      ...s,
      audio,
      lead: LEAD,
      voiceFrames,
      frames: LEAD + voiceFrames + tail,
      chunksH: conPalabras(chunks(s.texto, s.voz, alignment, seconds, 44), s, ws),
      chunksV: conPalabras(chunks(s.texto, s.voz, alignment, seconds, 24), s, ws),
      words: ws,
    });
  }
  writeFileSync(
    `src/yt/timings/${guion.id}.json`,
    JSON.stringify({ ...guion, escenas, mudo }, null, 1)
  );
  writeFileSync(
    `out/youtube/${guion.id}.vtt`,
    vtt(escenas.map((e) => ({ ...e, chunks: e.chunksH })))
  );
  writeFileSync(`out/youtube/${guion.id}.txt`, textos(guion, escenas));
  ready.push(guion.id);
  const total = escenas.reduce((a, s) => a + s.frames, 0) / FPS;
  console.log(`${guion.id}: ${total.toFixed(1)} s${mudo ? ' (borrador mudo: faltan voces)' : ''}`);
}

const lines = ready.map((k, i) => `import t${i} from './${k}.json';`);
lines.push('', 'export const YT = {', ...ready.map((k, i) => `  '${k}': t${i},`), '};', '');
writeFileSync('src/yt/timings/index.ts', lines.join('\n'));
