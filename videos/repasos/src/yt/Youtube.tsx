import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { C, FONT } from '../theme';
import { useLexend } from '../Video';
import { useFmt } from './fmt';
import { Chip, Cortina, Fondo, Isotipo, Karaoke, clamp, cueF } from './kit';
import { FASES } from './scenes';
import { YT } from './timings';
import type { EscenaLista, FaseProps, VideoYT } from './types';

export const videoFor = (id: string) => (YT as unknown as Record<string, VideoYT>)[id];

/** Las escenas de cada formato: el Short puede saltarse las que son solo del horizontal. */
export const escenasDe = (id: string, v: boolean) => {
  const escenas = (videoFor(id)?.escenas ?? []).filter((e) => !e.en || e.en === (v ? 'v' : 'h'));
  // Shorts no tiene pantalla final: el cierre se queda con 3 s después de la voz, no con 8.
  return v
    ? escenas.map((e, i) => (i === escenas.length - 1 ? { ...e, frames: e.frames - CORTE_V } : e))
    : escenas;
};

export const framesDe = (id: string, v: boolean) =>
  escenasDe(id, v).reduce((a, e) => a + e.frames, 0);

const MUSICA = 0.05;
const CORTE_V = 150;
const SALIDA = 8;

/** Las fases de una escena, cada una desde su palabra y con su entrada. */
function Escena({ e }: { e: EscenaLista }) {
  const frame = useCurrentFrame();
  const base: FaseProps = {
    ...e.fases[0],
    lead: e.lead,
    voiceFrames: e.voiceFrames,
    frames: e.frames,
    words: e.words,
  };
  const starts = e.fases.map((f, i) =>
    i === 0 ? 0 : Math.max(1, cueF(base, f, i / e.fases.length) - 4)
  );
  return (
    <>
      {e.fases.map((f, i) => {
        const from = starts[i];
        const to = starts[i + 1] ?? e.frames;
        const Fase = FASES[f.tipo];
        const local = frame - from;
        const inT = i === 0 ? 1 : interpolate(local, [0, 12], [0, 1], clamp);
        const outT =
          i === e.fases.length - 1
            ? 0
            : interpolate(frame, [to - 2, to + SALIDA - 2], [0, 1], clamp);
        return (
          <Sequence key={i} from={from} durationInFrames={to - from + SALIDA}>
            <AbsoluteFill
              style={{
                opacity: inT * (1 - outT),
                transform: `scale(${0.96 + 0.04 * inT + 0.04 * outT})`,
              }}
            >
              <Fase
                {...f}
                lead={e.lead - from}
                voiceFrames={e.voiceFrames}
                frames={to - from}
                words={e.words}
              />
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </>
  );
}

/** Logo y capítulo arriba; en el horizontal, la barra de avance. */
function Marco({ capitulo, total }: { capitulo: string; total: number }) {
  const frame = useCurrentFrame();
  const { v } = useFmt();
  if (!capitulo) return null;
  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: v ? 70 : 54,
          left: v ? 0 : 70,
          right: v ? 0 : undefined,
          display: 'flex',
          justifyContent: v ? 'center' : 'flex-start',
          alignItems: 'center',
          gap: 18,
        }}
      >
        <Isotipo size={v ? 64 : 56} />
        <Chip tone="glass" size={v ? 24 : 22}>
          {capitulo}
        </Chip>
      </div>
      {!v && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 8,
            background: 'rgba(255,255,255,.08)',
          }}
        >
          <div
            style={{ width: `${(frame / total) * 100}%`, height: '100%', background: C.yellow }}
          />
        </div>
      )}
    </>
  );
}

// Ni en la portada ni en el cierre: ahí manda la marca.
function capituloEn(escenas: EscenaLista[], frame: number) {
  let from = 0;
  for (const [i, e] of escenas.entries()) {
    if (frame < from + e.frames) return i === 0 || i === escenas.length - 1 ? '' : e.capitulo;
    from += e.frames;
  }
  return '';
}

export function Youtube({ id }: { id: string }) {
  useLexend();
  const { v } = useFmt();
  const { durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();
  const video = videoFor(id);
  const escenas = escenasDe(id, v);
  const music = interpolate(
    frame,
    [0, 30, durationInFrames - 90, durationInFrames],
    [0, MUSICA, MUSICA, 0],
    clamp
  );
  let from = 0;
  const cuts: number[] = [];
  return (
    <AbsoluteFill style={{ background: C.deep }}>
      <Fondo />
      <Audio src={staticFile('musica.wav')} volume={music} loop />
      {escenas.map((e, i) => {
        const start = from;
        from += e.frames;
        if (i > 0) cuts.push(start);
        return (
          <Sequence key={e.id} from={start} durationInFrames={e.frames}>
            <Escena e={e} />
            {e.audio && (
              <Sequence from={e.lead}>
                <Audio src={staticFile(e.audio)} />
              </Sequence>
            )}
            <Karaoke chunks={v ? e.chunksV : e.chunksH} start={e.lead} />
          </Sequence>
        );
      })}
      <Marco capitulo={capituloEn(escenas, frame)} total={durationInFrames} />
      {cuts.map((c) => (
        <Cortina key={c} at={c} />
      ))}
      {video?.mudo && (
        <div
          style={{
            position: 'absolute',
            top: v ? 150 : 40,
            right: 40,
            fontFamily: FONT,
            fontSize: 24,
            fontWeight: 700,
            color: C.ink,
            background: C.yellow,
            padding: '8px 16px',
            borderRadius: 10,
          }}
        >
          BORRADOR SIN VOZ
        </div>
      )}
    </AbsoluteFill>
  );
}
