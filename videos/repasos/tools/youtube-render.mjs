// Render de YouTube: el horizontal, el Short y la miniatura de cada guion, con el audio a -14 LUFS
// (YouTube baja lo que suena más fuerte, pero no sube lo que suena más bajo).
// Uso: node tools/youtube-render.mjs [id …] [--borradores] [--browser-executable=…]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, renameSync } from 'node:fs';

const args = process.argv.slice(2);
const pass = args.filter((a) => a.startsWith('--browser-executable='));
const borradores = args.includes('--borradores');
const pedidos = args.filter((a) => !a.startsWith('--'));
const ids = readdirSync('src/yt/timings')
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(`src/yt/timings/${f}`, 'utf8')))
  .filter((v) => (pedidos.length ? pedidos.includes(v.id) : true))
  .filter((v) => borradores || !v.mudo || pedidos.includes(v.id))
  .map((v) => v.id);

const run = (cmd, a) => execFileSync(cmd, a, { stdio: 'inherit' });

for (const id of ids) {
  for (const [comp, file] of [
    [`YT-${id}`, `out/youtube/${id}.mp4`],
    [`YT-${id}-short`, `out/youtube/${id}-short.mp4`],
  ]) {
    const raw = file.replace('.mp4', '.sin-normalizar.mp4');
    run('npx', ['remotion', 'render', 'src/index.ts', comp, raw, '--crf=18', ...pass]);
    run('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      raw,
      '-c:v',
      'copy',
      '-af',
      'loudnorm=I=-14:TP=-1.5:LRA=11',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      file,
    ]);
    renameSync(raw, `/tmp/${id}-${Date.now()}.mp4`);
  }
  run('npx', [
    'remotion',
    'still',
    'src/index.ts',
    `YT-${id}-miniatura`,
    `out/youtube/${id}-miniatura.png`,
    ...pass,
  ]);
  console.log(`${id}: listo en out/youtube/`);
}
