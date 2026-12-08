import type { CSSProperties, ReactNode } from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { Chunk } from '../components';
import { C, FONT } from '../theme';
import { useFmt } from './fmt';
import type { Cue, FaseProps, Icono } from './types';

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Frame de la fase en que la voz dice `palabra`; sin palabra, una fracción de la voz. */
export function cueF(p: FaseProps, c: Cue | string | undefined, fallback = 0) {
  const { palabra, vez = 0 } = typeof c === 'string' ? { palabra: c } : (c ?? {});
  if (!palabra) return Math.round(p.lead + p.voiceFrames * fallback);
  const hits = p.words.filter((x) => x.w === palabra.toLowerCase());
  const hit = hits[vez] ?? hits[hits.length - 1];
  return hit ? p.lead + hit.f : Math.round(p.lead + p.voiceFrames * fallback);
}

/** Entrada con resorte desde `delay`: 0 → 1. */
export function useSpring(delay = 0, damping = 14, stiffness = 140) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, stiffness, mass: 0.7 } });
}

export function useLinear(from: number, to: number) {
  return interpolate(useCurrentFrame(), [from, to], [0, 1], clamp);
}

/** Entra subiendo y sin desenfoque. */
export function Enter({
  delay = 0,
  y = 40,
  children,
  style,
}: {
  delay?: number;
  y?: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const p = useSpring(delay);
  return (
    <div
      style={{
        opacity: Math.min(1, p * 1.4),
        transform: `translateY(${(1 - p) * y}px)`,
        filter: `blur(${(1 - Math.min(1, p)) * 10}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

const PATHS: Record<Icono, string[]> = {
  chat: ['M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 20.5l1.6-5.2A8.4 8.4 0 1 1 21 11.5z'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21a8 8 0 0 1 16 0'],
  check: ['M20 6 9 17l-5-5'],
  mail: ['M3 5h18v14H3z', 'm3 7 9 6 9-6'],
  phone: ['M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z', 'M11 18h2'],
  cap: ['M2 9l10-5 10 5-10 5z', 'M6 11.5V16c3 2.5 9 2.5 12 0v-4.5', 'M22 9v5'],
  doc: ['M14 3H6v18h12V7z', 'M14 3v4h4', 'M9 13h6', 'M9 17h4'],
  id: [
    'M3 5h18v14H3z',
    'M9 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    'M5.5 16a3.5 3.5 0 0 1 7 0',
    'M15 10h3',
    'M15 14h3',
  ],
  calendar: ['M4 5h16v16H4z', 'M4 10h16', 'M9 3v4', 'M15 3v4'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'm9 12 2 2 4-4'],
  book: ['M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z', 'M20 19v2H6'],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
  spark: ['M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z'],
  route: [
    'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    'M18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    'M8 17h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7',
  ],
  question: [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'M9.6 9a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .9-1 1.6v.6',
    'M12 17h.01',
  ],
  card: ['M3 6h18v12H3z', 'M3 10h18', 'M7 15h4'],
  play: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M10 8.5v7l5.5-3.5z'],
};

/** Ícono de trazo que se dibuja con `progress` (0–1). */
export function Icon({
  name,
  size = 48,
  color = C.white,
  progress = 1,
  width = 2,
}: {
  name: Icono;
  size?: number;
  color?: string;
  progress?: number;
  width?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name].map((d, i) => (
        <path key={i} d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - progress} />
      ))}
    </svg>
  );
}

/** Fondo de marca: degradado, luces que se mueven y una rejilla de puntos que se desliza. */
export function Fondo() {
  const frame = useCurrentFrame();
  const { W, H } = useFmt();
  const a = Math.sin(frame / 90) * 120;
  const b = Math.cos(frame / 110) * 90;
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(150deg, ${C.blue} -20%, ${C.navy} 35%, ${C.deep} 80%)`,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          width: W * 0.8,
          height: W * 0.8,
          borderRadius: 9999,
          left: -W * 0.25 + a,
          top: -W * 0.3 + b,
          background: 'radial-gradient(circle, rgba(79,141,245,.45), transparent 62%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: W * 0.7,
          height: W * 0.7,
          borderRadius: 9999,
          right: -W * 0.25 - a,
          bottom: -W * 0.3 - b,
          background: 'radial-gradient(circle, rgba(245,196,0,.18), transparent 62%)',
        }}
      />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: 0.16 }}>
        <defs>
          <pattern
            id="dots"
            width={44}
            height={44}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${(frame * 0.4) % 44} ${(frame * 0.25) % 44})`}
          >
            <circle cx={2} cy={2} r={2} fill="white" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#dots)" />
      </svg>
    </AbsoluteFill>
  );
}

/** Cortina entre escenas: una franja amarilla y una azul cruzan en diagonal (`at` = el corte). */
export function Cortina({ at }: { at: number }) {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [at - 9, at + 9], [0, 1], clamp);
  if (t <= 0 || t >= 1) return null;
  const band = (offset: number, color: string) => {
    const x = interpolate(t, [0, 1], [-60 + offset, 160 + offset]);
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: color,
          clipPath: `polygon(${x - 40}% 0, ${x}% 0, ${x - 20}% 100%, ${x - 60}% 100%)`,
        }}
      />
    );
  };
  return (
    <AbsoluteFill>
      {band(0, C.yellow)}
      {band(-22, C.blue)}
    </AbsoluteFill>
  );
}

/** Subtítulo grande con la palabra que suena en amarillo. */
export function Karaoke({
  chunks,
  start,
}: {
  chunks: (Chunk & { ws?: number[] })[];
  start: number;
}) {
  const frame = useCurrentFrame() - start;
  const { v } = useFmt();
  if (!chunks.length) return null;
  const current = chunks.find((c) => frame < c.to) ?? chunks[chunks.length - 1];
  const end = chunks[chunks.length - 1].to;
  const opacity = interpolate(frame, [-4, 3, end + 10, end + 18], [0, 1, 1, 0], clamp);
  const words = current.text.split(' ');
  const total = current.text.length;
  let acc = 0;
  const pop = interpolate(frame, [current.from, current.from + 6], [0.92, 1], clamp);
  return (
    <div
      style={{
        position: 'absolute',
        left: v ? 60 : 200,
        right: v ? 140 : 200,
        ...(v ? { top: 1370 } : { bottom: 54 }),
        display: 'flex',
        justifyContent: 'center',
        opacity,
      }}
    >
      <div
        style={{
          background: 'rgba(8,28,69,.82)',
          border: '2px solid rgba(255,255,255,.12)',
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: v ? 52 : 42,
          lineHeight: 1.25,
          textAlign: 'center',
          padding: v ? '18px 30px' : '12px 28px',
          borderRadius: 22,
          transform: `scale(${pop})`,
        }}
      >
        {words.map((w, i) => {
          // Con la hora de cada palabra (texto igual a la voz) o, si no, repartida por letras.
          const at = current.ws?.[i] ?? current.from + ((current.to - current.from) * acc) / total;
          acc += w.length + 1;
          const said = frame >= at;
          const next =
            i + 1 < words.length
              ? (current.ws?.[i + 1] ?? current.from + ((current.to - current.from) * acc) / total)
              : current.to;
          const now = said && frame < next;
          return (
            <span key={i} style={{ color: now ? C.yellow : C.white, opacity: said ? 1 : 0.55 }}>
              {w}
              {i < words.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function Chip({
  children,
  tone = 'yellow',
  size = 26,
}: {
  children: ReactNode;
  tone?: 'yellow' | 'glass';
  size?: number;
}) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        background: tone === 'yellow' ? C.yellow : 'rgba(255,255,255,.12)',
        border: tone === 'yellow' ? 'none' : '1.5px solid rgba(255,255,255,.25)',
        color: tone === 'yellow' ? C.ink : C.white,
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: size,
        letterSpacing: 2,
        textTransform: 'uppercase',
        padding: '10px 22px',
        borderRadius: 999,
      }}
    >
      {children}
    </span>
  );
}

/** Resaltador amarillo que se pinta detrás de un texto desde `delay`. */
export function Marca({ delay, children }: { delay: number; children: ReactNode }) {
  const p = useLinear(delay, delay + 12);
  return (
    <span
      style={{ position: 'relative', display: 'inline-block', color: p > 0.5 ? C.ink : C.white }}
    >
      <span
        style={{
          position: 'absolute',
          left: -12,
          right: -12,
          top: '8%',
          bottom: '2%',
          background: C.yellow,
          borderRadius: 14,
          transform: `scaleX(${p}) skewX(-6deg)`,
          transformOrigin: 'left center',
        }}
      />
      <span style={{ position: 'relative' }}>{children}</span>
    </span>
  );
}

/** Un celular con su pantalla (440×900 por defecto). */
export function Telefono({
  children,
  scale = 1,
  style,
}: {
  children: ReactNode;
  scale?: number;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        width: 440 * scale,
        height: 900 * scale,
        borderRadius: 64 * scale,
        background: '#0B1220',
        padding: 14 * scale,
        boxShadow: '0 40px 90px rgba(0,0,0,.45), inset 0 0 0 2px rgba(255,255,255,.12)',
        position: 'relative',
        ...style,
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: 52 * scale,
          overflow: 'hidden',
          background: '#EEF2F7',
          position: 'relative',
        }}
      >
        {children}
      </div>
      <div
        style={{
          position: 'absolute',
          top: 26 * scale,
          left: '50%',
          width: 120 * scale,
          height: 32 * scale,
          borderRadius: 20 * scale,
          background: '#0B1220',
          transform: 'translateX(-50%)',
        }}
      />
    </div>
  );
}

/** Onda de un toque del dedo en (x, y), desde `at`. */
export function Toque({ at, x, y }: { at: number; x: number | string; y: number | string }) {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [at, at + 18], [0, 1], clamp);
  if (frame < at - 10 || t >= 1) return null;
  const dot = interpolate(frame, [at - 10, at, at + 6], [0, 1, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: x, top: y, pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          width: 54,
          height: 54,
          left: -27,
          top: -27,
          borderRadius: 99,
          background: 'rgba(12,21,34,.35)',
          opacity: dot,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 60 + 80 * t,
          height: 60 + 80 * t,
          left: -(30 + 40 * t),
          top: -(30 + 40 * t),
          borderRadius: 999,
          border: `4px solid ${C.blue}`,
          opacity: 1 - t,
        }}
      />
    </div>
  );
}

export function Isotipo({ size = 64, white = true }: { size?: number; white?: boolean }) {
  return (
    <Img
      src={staticFile(`brand/alba-isotipo${white ? '-white' : ''}.png`)}
      style={{ width: size, height: size }}
    />
  );
}

/** Título de una fase: chip y encabezado. */
export function Encabezado({
  pill,
  titulo,
  sub,
  align = 'left',
  delay = 0,
  size,
}: {
  pill?: string;
  titulo?: string;
  sub?: string;
  align?: 'left' | 'center';
  delay?: number;
  size?: number;
}) {
  const { v } = useFmt();
  return (
    <div style={{ textAlign: align }}>
      {pill && (
        <Enter delay={delay}>
          <Chip>{pill}</Chip>
        </Enter>
      )}
      {titulo && (
        <Enter delay={delay + 4}>
          <div
            style={{
              fontFamily: FONT,
              fontWeight: 700,
              fontSize: size ?? (v ? 84 : 76),
              lineHeight: 1.05,
              letterSpacing: -1.5,
              color: C.white,
              marginTop: pill ? 20 : 0,
            }}
          >
            {titulo}
          </div>
        </Enter>
      )}
      {sub && (
        <Enter delay={delay + 9}>
          <div
            style={{
              fontFamily: FONT,
              fontWeight: 400,
              fontSize: v ? 40 : 36,
              lineHeight: 1.3,
              color: 'rgba(255,255,255,.78)',
              marginTop: 16,
            }}
          >
            {sub}
          </div>
        </Enter>
      )}
    </div>
  );
}
