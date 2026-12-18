import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT } from '../theme';
import { useFmt } from './fmt';
import {
  Chip,
  Encabezado,
  Enter,
  Icon,
  Isotipo,
  Marca,
  Telefono,
  Toque,
  clamp,
  cueF,
  useLinear,
  useSpring,
} from './kit';
import type { Bloque, FaseProps, Linea, Mensaje, PantallaApp, Paso } from './types';

/** Frame de entrada de cada elemento: su palabra o repartidos a lo largo de la voz. */
const cuesOf = (p: FaseProps, items: { palabra?: string; vez?: number }[], from = 0) =>
  items.map((it, i) =>
    Math.max(0, cueF(p, it, from + ((1 - from) * (i + 0.5)) / (items.length + 0.5)))
  );

// ---- Gancho: frases grandes que entran palabra por palabra ----

function Frase({ l, at, size }: { l: Linea; at: number; size: number }) {
  const frame = useCurrentFrame();
  const words = l.texto.split(' ');
  const mark = l.destacar ? l.texto.indexOf(l.destacar) : -1;
  let pos = 0;
  const parts: { text: string; marked: boolean; i: number }[] = [];
  words.forEach((w, i) => {
    const inside = mark >= 0 && pos >= mark && pos < mark + (l.destacar?.length ?? 0);
    parts.push({ text: w, marked: inside, i });
    pos += w.length + 1;
  });
  const marked = parts.filter((x) => x.marked);
  const plain = (x: (typeof parts)[number]) => {
    const d = at + x.i * 3;
    const t = interpolate(frame, [d, d + 10], [0, 1], clamp);
    return (
      <span
        key={x.i}
        style={{
          display: 'inline-block',
          opacity: t,
          transform: `translateY(${(1 - t) * 40}px)`,
          filter: `blur(${(1 - t) * 8}px)`,
          marginRight: '0.25em',
        }}
      >
        {x.text}
      </span>
    );
  };
  const first = marked[0]?.i ?? -1;
  return (
    <div
      style={{
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1.12,
        letterSpacing: -2,
        color: C.white,
      }}
    >
      {parts.map((x) => {
        if (!x.marked) return plain(x);
        if (x.i !== first) return null;
        const d = at + first * 3;
        return (
          <span
            key="m"
            style={{
              display: 'inline-block',
              marginRight: '0.25em',
              opacity: interpolate(frame, [d, d + 8], [0, 1], clamp),
            }}
          >
            <Marca delay={d + 6}>{marked.map((m) => m.text).join(' ')}</Marca>
          </span>
        );
      })}
    </div>
  );
}

export function Gancho(p: FaseProps) {
  const { v } = useFmt();
  const frame = useCurrentFrame();
  const lineas = p.lineas ?? [];
  const at = cuesOf(p, lineas).map((f, i) => (i === 0 ? Math.min(f, 6) : f));
  return (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        padding: v ? '0 80px 380px' : '0 160px 80px',
        textAlign: 'center',
      }}
    >
      <svg
        width={v ? 1300 : 1500}
        height={v ? 1300 : 1500}
        viewBox="0 0 100 100"
        style={{ position: 'absolute', opacity: 0.22, transform: `rotate(${frame * 0.15}deg)` }}
      >
        <circle
          cx={50}
          cy={50}
          r={46}
          fill="none"
          stroke={C.yellow}
          strokeWidth={0.4}
          strokeDasharray="2 3"
        />
        <circle cx={50} cy={50} r={36} fill="none" stroke="white" strokeWidth={0.25} />
      </svg>
      {p.pill && (
        <Enter delay={2} style={{ marginBottom: 34 }}>
          <Chip>{p.pill}</Chip>
        </Enter>
      )}
      {lineas.map((l, i) => (
        <Frase key={i} l={l} at={at[i]} size={v ? 112 : 124} />
      ))}
    </AbsoluteFill>
  );
}

/** Las conversaciones y pantallas dibujadas son de ejemplo: lo dicen. */
const Ejemplo = () => (
  <span
    style={{
      fontFamily: FONT,
      fontSize: 15,
      fontWeight: 700,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: C.ink,
      background: C.yellow,
      borderRadius: 8,
      padding: '4px 8px',
    }}
  >
    Ejemplo
  </span>
);

// ---- Chat: la conversación con el asesor en un celular ----

const BUBBLE_W = 300;
const bubbleH = (m: Mensaje) => (m.archivo ? 86 : Math.ceil(m.texto.length / 22) * 34 + 34);

function Burbuja({ m, at }: { m: Mensaje; at: number }) {
  const frame = useCurrentFrame();
  const typing = m.de === 'alba' && frame >= at - 26 && frame < at;
  const p = useSpring(at, 12, 170);
  const mine = m.de === 'tu';
  if (typing)
    return (
      <div
        style={{
          alignSelf: 'flex-start',
          background: C.white,
          borderRadius: 20,
          padding: '14px 18px',
          display: 'flex',
          gap: 6,
          boxShadow: '0 2px 6px rgba(0,0,0,.08)',
        }}
      >
        {[0, 1, 2].map((d) => (
          <div
            key={d}
            style={{
              width: 10,
              height: 10,
              borderRadius: 9,
              background: C.muted,
              opacity: 0.35 + 0.65 * Math.abs(Math.sin((frame + d * 5) / 6)),
            }}
          />
        ))}
      </div>
    );
  if (frame < at) return null;
  return (
    <div
      style={{
        alignSelf: mine ? 'flex-end' : 'flex-start',
        maxWidth: BUBBLE_W,
        background: mine ? '#D7E6FF' : C.white,
        color: C.ink,
        borderRadius: 20,
        borderBottomRightRadius: mine ? 6 : 20,
        borderBottomLeftRadius: mine ? 20 : 6,
        padding: '12px 16px',
        fontFamily: FONT,
        fontSize: 25,
        lineHeight: 1.36,
        boxShadow: '0 2px 6px rgba(0,0,0,.08)',
        transform: `scale(${0.7 + 0.3 * p})`,
        transformOrigin: mine ? 'right bottom' : 'left bottom',
        opacity: Math.min(1, p * 1.5),
      }}
    >
      {m.archivo ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              background: C.blue,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Icon name="doc" size={28} />
          </div>
          <div style={{ fontWeight: 600 }}>{m.texto}</div>
        </div>
      ) : (
        m.texto
      )}
    </div>
  );
}

function PantallaChat({ p }: { p: FaseProps }) {
  const frame = useCurrentFrame();
  const mensajes = p.mensajes ?? [];
  const at = cuesOf(p, mensajes);
  const AREA = 640;
  // Lo que ocupan los mensajes ya visibles; la lista sube, suave, cuando no caben.
  const overflow = (f: number) =>
    Math.max(
      0,
      mensajes.reduce(
        (acc, m, i) => (f >= at[i] - (m.de === 'alba' ? 26 : 0) ? acc + bubbleH(m) + 14 : acc),
        0
      ) - AREA
    );
  const shift =
    Array.from({ length: 10 }, (_, k) => overflow(frame - k)).reduce((a, b) => a + b, 0) / 10;
  return (
    <>
      <div
        style={{
          background: C.navy,
          color: C.white,
          padding: '62px 22px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          fontFamily: FONT,
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 99,
            background: C.white,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Isotipo size={40} white={false} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 24 }}>ALBA · Asesor</div>
          <div style={{ fontSize: 18, opacity: 0.75 }}>en línea</div>
        </div>
        <Ejemplo />
      </div>
      <div
        style={{
          position: 'absolute',
          top: 132,
          bottom: 86,
          left: 0,
          right: 0,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            padding: '18px 18px',
            transform: `translateY(${-shift}px)`,
          }}
        >
          {mensajes.map((m, i) => (
            <Burbuja key={i} m={m} at={at[i]} />
          ))}
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 86,
          background: C.white,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '0 18px',
          fontFamily: FONT,
          fontSize: 20,
          color: C.muted,
        }}
      >
        <div
          style={{
            flex: 1,
            height: 50,
            borderRadius: 30,
            background: '#EEF2F7',
            display: 'flex',
            alignItems: 'center',
            padding: '0 20px',
          }}
        >
          Escribe un mensaje
        </div>
        <div
          style={{
            width: 50,
            height: 50,
            borderRadius: 99,
            background: C.blue,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Icon name="chat" size={26} />
        </div>
      </div>
    </>
  );
}

/** Texto a un lado (o arriba) y un celular al otro: base del chat, la app y las capturas. */
function ConCelular({
  p,
  children,
  aside,
}: {
  p: FaseProps;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  const { v } = useFmt();
  const phone = useSpring(2, 16, 110);
  const frame = useCurrentFrame();
  const float = Math.sin(frame / 30) * 6;
  const tel = (
    <Telefono
      scale={v ? 1 : 0.96}
      style={{
        transform: `translateY(${(1 - phone) * 300 + float}px) rotate(${(1 - phone) * 6}deg)`,
        opacity: Math.min(1, phone * 1.5),
      }}
    >
      {children}
    </Telefono>
  );
  if (v)
    return (
      <AbsoluteFill style={{ alignItems: 'center', paddingTop: 160 }}>
        <div style={{ padding: '0 80px', marginBottom: 24, width: '100%' }}>
          <Encabezado pill={p.pill} titulo={p.titulo} align="center" size={68} />
        </div>
        {tel}
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill
      style={{ flexDirection: 'row', alignItems: 'center', padding: '40px 160px 80px', gap: 120 }}
    >
      <div style={{ flex: 1 }}>
        <Encabezado pill={p.pill} titulo={p.titulo} sub={p.sub} />
        {aside}
      </div>
      {tel}
    </AbsoluteFill>
  );
}

export function Chat(p: FaseProps) {
  return (
    <ConCelular p={p}>
      <PantallaChat p={p} />
    </ConCelular>
  );
}

// ---- Pasos: un camino que se dibuja de un paso al siguiente ----

export function Pasos(p: FaseProps) {
  const { v } = useFmt();
  const frame = useCurrentFrame();
  const items = p.items ?? [];
  const at = cuesOf(p, items);
  const active = at.reduce((acc, f, i) => (frame >= f ? i : acc), -1);
  const n = items.length;
  if (v) {
    const top = 470;
    const gap = Math.min(230, 820 / Math.max(1, n - 1));
    const lineTo = interpolate(frame, at.length ? [at[0], at[n - 1] + 10] : [0, 1], [0, 1], clamp);
    return (
      <AbsoluteFill>
        <div style={{ position: 'absolute', top: 170, left: 80, right: 80 }}>
          <Encabezado pill={p.pill} titulo={p.titulo} />
        </div>
        <div
          style={{
            position: 'absolute',
            left: 154,
            top: top + 50,
            width: 6,
            height: gap * (n - 1) * lineTo,
            background: C.yellow,
            borderRadius: 3,
          }}
        />
        {items.map((it, i) => (
          <PasoNodo
            key={i}
            it={it}
            i={i}
            at={at[i]}
            active={active}
            style={{ position: 'absolute', left: 80, right: 80, top: top + gap * i }}
            row
          />
        ))}
      </AbsoluteFill>
    );
  }
  const left = 230;
  const span = 1460;
  const x = (i: number) => left + (n === 1 ? span / 2 : (span * i) / (n - 1));
  const lineTo = n > 1 ? interpolate(frame, [at[0], at[n - 1]], [0, 1], clamp) : 0;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 120, left: 160, right: 300 }}>
        <Encabezado pill={p.pill} titulo={p.titulo} />
      </div>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <path
          d={`M${x(0)} 560 L${x(n - 1)} 560`}
          stroke="rgba(255,255,255,.18)"
          strokeWidth={6}
          strokeDasharray="4 14"
          strokeLinecap="round"
        />
        <path
          d={`M${x(0)} 560 L${x(n - 1)} 560`}
          stroke={C.yellow}
          strokeWidth={6}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - lineTo}
        />
      </svg>
      {items.map((it, i) => (
        <PasoNodo
          key={i}
          it={it}
          i={i}
          at={at[i]}
          active={active}
          style={{ position: 'absolute', left: x(i) - 170, width: 340, top: 470 }}
        />
      ))}
    </AbsoluteFill>
  );
}

function PasoNodo({
  it,
  i,
  at,
  active,
  style,
  row,
}: {
  it: Paso;
  i: number;
  at: number;
  active: number;
  style: React.CSSProperties;
  row?: boolean;
}) {
  const frame = useCurrentFrame();
  const p = useSpring(at, 11, 160);
  const shown = frame >= at;
  const isActive = i === active;
  const done = i < active;
  const draw = useLinear(at + 2, at + 22);
  const glow = isActive ? 0.5 + 0.5 * Math.sin(frame / 6) : 0;
  const size = row ? 150 : 180;
  return (
    <div
      style={{
        ...style,
        display: 'flex',
        flexDirection: row ? 'row' : 'column',
        alignItems: 'center',
        gap: row ? 36 : 20,
        opacity: shown ? 1 : 0.28,
      }}
    >
      <div
        style={{
          width: size,
          height: size,
          flex: 'none',
          borderRadius: 999,
          background: isActive ? C.yellow : shown ? C.white : 'rgba(255,255,255,.12)',
          display: 'grid',
          placeItems: 'center',
          transform: `scale(${shown ? 0.6 + 0.4 * p : 0.8})`,
          boxShadow: isActive
            ? `0 0 0 ${10 + 10 * glow}px rgba(245,196,0,.25)`
            : '0 18px 40px rgba(0,0,0,.25)',
          position: 'relative',
        }}
      >
        <Icon
          name={it.icono ?? 'spark'}
          size={size * 0.46}
          color={shown ? C.navy : C.white}
          progress={shown ? draw : 1}
          width={2.2}
        />
        <div
          style={{
            position: 'absolute',
            top: -6,
            right: -6,
            width: 50,
            height: 50,
            borderRadius: 99,
            background: done ? C.green : C.blue,
            border: '4px solid white',
            display: 'grid',
            placeItems: 'center',
            fontFamily: FONT,
            fontWeight: 700,
            fontSize: 24,
            color: C.white,
          }}
        >
          {done ? <Icon name="check" size={26} width={3.5} /> : i + 1}
        </div>
      </div>
      <div
        style={{ textAlign: row ? 'left' : 'center', transform: `translateY(${(1 - p) * 20}px)` }}
      >
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 700,
            fontSize: row ? 46 : 38,
            color: C.white,
            lineHeight: 1.1,
          }}
        >
          {it.titulo}
        </div>
        {it.texto && (
          <div
            style={{
              fontFamily: FONT,
              fontSize: row ? 32 : 27,
              color: 'rgba(255,255,255,.78)',
              marginTop: 10,
              lineHeight: 1.3,
            }}
          >
            {it.texto}
          </div>
        )}
      </div>
    </div>
  );
}

// ---- Lista: tarjetas que se marcan ----

export function Lista(p: FaseProps) {
  const { v } = useFmt();
  const items = p.items ?? [];
  const at = cuesOf(p, items);
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          top: v ? 170 : 120,
          left: v ? 80 : 160,
          right: v ? 80 : 300,
        }}
      >
        <Encabezado pill={p.pill} titulo={p.titulo} sub={v ? undefined : p.sub} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: v ? 80 : 160,
          right: v ? 130 : 160,
          top: v ? 480 : 430,
          display: 'flex',
          flexDirection: v ? 'column' : 'row',
          gap: v ? 34 : 40,
        }}
      >
        {items.map((it, i) => (
          <Tarjeta key={i} it={it} at={at[i]} v={v} />
        ))}
      </div>
    </AbsoluteFill>
  );
}

function Tarjeta({ it, at, v }: { it: Paso; at: number; v: boolean }) {
  const frame = useCurrentFrame();
  const p = useSpring(at, 12, 150);
  const check = useLinear(at + 10, at + 24);
  const stamp = useSpring(at + 10, 8, 200);
  const icon = useLinear(at + 4, at + 22);
  // Antes de su palabra, el hueco de la tarjeta: se ve cuántas vienen.
  if (frame < at)
    return (
      <div
        style={{
          flex: 1,
          minHeight: v ? 156 : 300,
          borderRadius: 32,
          border: '3px dashed rgba(255,255,255,.22)',
          opacity: interpolate(frame, [0, 12], [0, 1], clamp),
        }}
      />
    );
  return (
    <div
      style={{
        flex: 1,
        background: C.white,
        borderRadius: 32,
        padding: v ? '30px 34px' : '40px 36px',
        display: 'flex',
        flexDirection: v ? 'row' : 'column',
        alignItems: v ? 'center' : 'flex-start',
        gap: v ? 28 : 24,
        boxShadow: '0 30px 60px rgba(0,0,0,.3)',
        opacity: Math.min(1, p * 1.5),
        transform: `translateY(${(1 - p) * 80}px) rotate(${(1 - p) * -4}deg)`,
        position: 'relative',
      }}
    >
      <div
        style={{
          width: v ? 96 : 104,
          height: v ? 96 : 104,
          flex: 'none',
          borderRadius: 28,
          background: C.blue,
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <Icon name={it.icono ?? 'check'} size={v ? 54 : 58} progress={icon} width={2.2} />
      </div>
      <div style={{ fontFamily: FONT, color: C.ink }}>
        <div style={{ fontWeight: 700, fontSize: v ? 44 : 40, lineHeight: 1.12 }}>{it.titulo}</div>
        {it.texto && (
          <div style={{ fontSize: v ? 30 : 28, color: C.muted, marginTop: 10, lineHeight: 1.3 }}>
            {it.texto}
          </div>
        )}
      </div>
      <div
        style={{
          position: 'absolute',
          top: -18,
          right: -18,
          width: 64,
          height: 64,
          borderRadius: 99,
          background: C.green,
          display: 'grid',
          placeItems: 'center',
          transform: `scale(${stamp})`,
          boxShadow: '0 8px 20px rgba(0,0,0,.25)',
        }}
      >
        <Icon name="check" size={36} width={3.5} progress={check} />
      </div>
    </div>
  );
}

// ---- App: pantallas de la plataforma dibujadas, con el dedo que toca ----

function BloqueApp({ b, at }: { b: Bloque; at: number }) {
  const frame = useCurrentFrame();
  const tap = at + 16;
  const pressed = b.toque ? interpolate(frame, [tap - 4, tap, tap + 6], [1, 0.95, 1], clamp) : 1;
  const on = b.toque ? frame >= tap : false;
  const base = { fontFamily: FONT, color: C.ink } as const;
  switch (b.tipo) {
    case 'titulo':
      return (
        <div style={{ ...base, fontWeight: 700, fontSize: 30, lineHeight: 1.15 }}>{b.texto}</div>
      );
    case 'texto':
      return (
        <div style={{ ...base, fontSize: 21, color: C.muted, lineHeight: 1.4 }}>{b.texto}</div>
      );
    case 'casilla':
      return (
        <div
          style={{
            ...base,
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            background: C.white,
            border: `2px solid ${on ? C.blue : C.line}`,
            borderRadius: 16,
            padding: '16px 18px',
            fontSize: 22,
            fontWeight: 600,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              border: `2.5px solid ${on ? C.blue : C.muted}`,
              background: on ? C.blue : 'transparent',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            {on && (
              <Icon
                name="check"
                size={22}
                width={3.5}
                progress={interpolate(frame, [tap, tap + 8], [0, 1], clamp)}
              />
            )}
          </div>
          {b.texto}
          {b.toque && <Toque at={tap} x={32} y="50%" />}
        </div>
      );
    case 'boton':
      return (
        <div
          style={{
            ...base,
            position: 'relative',
            background: C.blue,
            color: C.white,
            borderRadius: 999,
            padding: '18px 20px',
            textAlign: 'center',
            fontWeight: 700,
            fontSize: 23,
            transform: `scale(${pressed})`,
          }}
        >
          {b.texto}
          {b.toque && <Toque at={tap} x="50%" y="50%" />}
        </div>
      );
    case 'chips':
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {b.texto.split('·').map((c, i) => {
            const t = interpolate(frame, [at + 6 + i * 5, at + 14 + i * 5], [0, 1], clamp);
            return (
              <span
                key={i}
                style={{
                  ...base,
                  fontSize: 20,
                  fontWeight: 600,
                  background: '#E5EEFF',
                  color: C.navy,
                  borderRadius: 999,
                  padding: '10px 16px',
                  opacity: t,
                  transform: `scale(${0.7 + 0.3 * t})`,
                }}
              >
                {c.trim()}
              </span>
            );
          })}
        </div>
      );
    case 'barra': {
      const w = interpolate(frame, [at + 4, at + 30], [0, b.valor ?? 1], clamp);
      return (
        <div>
          <div style={{ ...base, fontSize: 19, color: C.muted, marginBottom: 8 }}>{b.texto}</div>
          <div style={{ height: 14, borderRadius: 9, background: C.line }}>
            <div
              style={{ width: `${w * 100}%`, height: '100%', borderRadius: 9, background: C.green }}
            />
          </div>
        </div>
      );
    }
    case 'exito': {
      const c = interpolate(frame, [at + 2, at + 20], [0, 1], clamp);
      return (
        <div
          style={{
            ...base,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
            padding: '24px 0',
          }}
        >
          <div
            style={{
              width: 110,
              height: 110,
              borderRadius: 99,
              background: C.green,
              display: 'grid',
              placeItems: 'center',
              transform: `scale(${0.5 + 0.5 * c})`,
            }}
          >
            <Icon name="check" size={66} width={3} progress={c} />
          </div>
          <div style={{ fontWeight: 700, fontSize: 28, textAlign: 'center' }}>{b.texto}</div>
        </div>
      );
    }
  }
}

function Pantalla({ s, at }: { s: PantallaApp; at: number }) {
  return (
    <>
      <div
        style={{
          background: C.white,
          padding: '64px 22px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          borderBottom: `1px solid ${C.line}`,
        }}
      >
        <Isotipo size={34} white={false} />
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 22, color: C.navy, flex: 1 }}>
          ALBA
        </div>
        <Ejemplo />
      </div>
      <div
        style={{
          padding: '24px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          zoom: 1.22,
        }}
      >
        {s.bloques.map((b, i) => (
          <BloqueApp key={i} b={b} at={at} />
        ))}
        {/* Lo demás de la pantalla, sin detalle: que no se vea vacía. */}
        {[0.9, 0.7].map((w, i) => (
          <div
            key={i}
            style={{
              background: C.white,
              borderRadius: 16,
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              opacity: 0.8,
            }}
          >
            <div style={{ width: `${w * 60}%`, height: 14, borderRadius: 7, background: C.line }} />
            <div
              style={{ width: `${w * 100}%`, height: 10, borderRadius: 5, background: '#EDF1F6' }}
            />
            <div
              style={{ width: `${w * 80}%`, height: 10, borderRadius: 5, background: '#EDF1F6' }}
            />
          </div>
        ))}
      </div>
    </>
  );
}

export function App(p: FaseProps) {
  const frame = useCurrentFrame();
  const { v } = useFmt();
  const pantallas = p.pantallas ?? [];
  const at = cuesOf(p, pantallas).map((f, i) => (i === 0 ? 0 : f));
  const current = at.reduce((acc, f, i) => (frame >= f ? i : acc), 0);
  const aside = (
    <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 18 }}>
      {pantallas.map((s, i) => (
        <Enter key={i} delay={at[i]} y={20}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              fontFamily: FONT,
              fontSize: 34,
              fontWeight: i === current ? 700 : 500,
              color: i === current ? C.white : 'rgba(255,255,255,.55)',
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 99,
                background:
                  i < current ? C.green : i === current ? C.yellow : 'rgba(255,255,255,.15)',
                display: 'grid',
                placeItems: 'center',
                color: C.ink,
                fontSize: 22,
              }}
            >
              {i < current ? <Icon name="check" size={24} width={3.5} /> : i + 1}
            </div>
            {s.encabezado}
          </div>
        </Enter>
      ))}
    </div>
  );
  return (
    <ConCelular p={{ ...p, titulo: v ? pantallas[current]?.encabezado : p.titulo }} aside={aside}>
      {pantallas.map((s, i) => {
        const from = at[i];
        const to = at[i + 1] ?? p.frames + 100;
        if (frame < from - 1 || frame > to + 12) return null;
        const x = interpolate(
          frame,
          [from, from + 12, Math.max(from + 13, to), Math.max(from + 14, to + 12)],
          [100, 0, 0, -100],
          clamp
        );
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              inset: 0,
              transform: `translateX(${i === 0 ? Math.min(0, x) : x}%)`,
              background: '#F6F8FB',
            }}
          >
            <Pantalla s={s} at={from} />
          </div>
        );
      })}
    </ConCelular>
  );
}

// ---- Pantalla real: una captura de la plataforma con la cámara que se acerca ----

export function Captura(p: FaseProps) {
  const frame = useCurrentFrame();
  const { v } = useFmt();
  const focos = p.focos ?? [];
  const at = cuesOf(p, focos);
  const cams = [
    { x: 0.5, y: 0.2, zoom: 1, f: 0, luz: 0 },
    ...focos.map((f, i) => ({
      x: f.x,
      y: f.y,
      zoom: f.zoom ?? 1.25,
      f: at[i],
      luz: f.zoom === 1 ? 0 : 1,
    })),
  ];
  const k = cams.reduce((acc, c, i) => (frame >= c.f ? i : acc), 0);
  const a = cams[k];
  const prev = cams[Math.max(0, k - 1)];
  const t = interpolate(frame, [a.f, a.f + 20], [0, 1], clamp);
  const ease = t * t * (3 - 2 * t);
  const mix = (x: number, y: number) => x + (y - x) * ease;
  const zoom = mix(prev.zoom, a.zoom);
  const fx = mix(prev.x, a.x);
  const fy = mix(prev.y, a.y);
  const luz = mix(prev.luz, a.luz);
  // La pantalla del celular mide 412 de ancho; la captura va arriba, a lo ancho.
  const SW = 412 * (v ? 1 : 0.96) - 28;
  const ratio = p.proporcion ?? 1.4;
  const px = fx * SW;
  const py = fy * SW * ratio;
  const nota = k > 0 ? focos[k - 1]?.nota : undefined;
  const aside = (
    <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 16 }}>
      {focos.map((f, i) =>
        f.nota ? (
          <Enter key={i} delay={at[i]} y={20}>
            <div
              style={{
                display: 'flex',
                gap: 16,
                alignItems: 'center',
                fontFamily: FONT,
                fontSize: 34,
                fontWeight: k - 1 === i ? 700 : 500,
                color: k - 1 === i ? C.white : 'rgba(255,255,255,.55)',
              }}
            >
              <Icon
                name="spark"
                size={34}
                color={k - 1 === i ? C.yellow : 'rgba(255,255,255,.4)'}
              />
              {f.nota}
            </div>
          </Enter>
        ) : null
      )}
    </div>
  );
  return (
    <ConCelular p={{ ...p, titulo: v && nota ? nota : p.titulo }} aside={aside}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: '#F6F8FB',
          overflow: 'hidden',
          paddingTop: 56,
        }}
      >
        <div
          style={{
            position: 'relative',
            transformOrigin: `${px}px ${py}px`,
            transform: `scale(${zoom})`,
          }}
        >
          <Img src={staticFile(p.src ?? '')} style={{ width: '100%', display: 'block' }} />
          {/* Lo demás se oscurece y queda un círculo de luz en lo que nombra la voz. */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              opacity: luz,
              background: `radial-gradient(circle ${130 / zoom}px at ${px}px ${py}px, transparent 96%, rgba(8,28,69,.55) 100%)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: px - 130 / zoom,
              top: py - 130 / zoom,
              width: 260 / zoom,
              height: 260 / zoom,
              borderRadius: 999,
              border: `${4 / zoom}px solid ${C.yellow}`,
              opacity: luz,
            }}
          />
        </div>
      </div>
    </ConCelular>
  );
}

// ---- Pregunta: la pregunta se escribe y la respuesta sube ----

export function Pregunta(p: FaseProps) {
  const frame = useCurrentFrame();
  const { v } = useFmt();
  const q = p.pregunta ?? '';
  const typed = Math.floor(
    interpolate(frame, [4, 4 + Math.min(45, q.length * 1.3)], [0, q.length], clamp)
  );
  const resp = p.respuesta;
  const r = resp ? Math.max(0, cueF(p, resp, 0.35)) : Infinity;
  const card = useSpring(r, 14, 120);
  const puntos = resp?.puntos ?? [];
  const end = p.lead + p.voiceFrames * 0.85;
  const lift = interpolate(frame, [r, r + 16], [0, v ? 120 : 140], clamp);
  return (
    <AbsoluteFill style={{ padding: v ? '200px 80px 0' : '110px 160px 0' }}>
      <div style={{ transform: `translateY(${v ? 260 - lift : 200 - lift}px)` }}>
        <Enter>
          <Chip>
            <Icon name="question" size={30} color={C.ink} /> {p.pill ?? 'Pregunta frecuente'}
          </Chip>
        </Enter>
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 700,
            fontSize: v ? 92 : 90,
            lineHeight: 1.08,
            letterSpacing: -1.5,
            color: C.white,
            marginTop: 26,
            maxWidth: v ? undefined : 1400,
          }}
        >
          {q.slice(0, typed)}
          <span
            style={{
              opacity: typed < q.length || Math.floor(frame / 15) % 2 ? 1 : 0,
              color: C.yellow,
            }}
          >
            |
          </span>
        </div>
      </div>
      {resp && (
        <div
          style={{
            position: 'absolute',
            left: v ? 80 : 160,
            right: v ? 80 : 160,
            top: v ? 760 : 560,
            background: C.white,
            borderRadius: 36,
            padding: v ? '40px 44px' : '36px 48px',
            boxShadow: '0 30px 70px rgba(0,0,0,.35)',
            opacity: Math.min(1, card * 1.4),
            transform: `translateY(${(1 - card) * 160}px)`,
            display: 'flex',
            flexDirection: v ? 'column' : 'row',
            flexWrap: 'wrap',
            gap: v ? 26 : 22,
            columnGap: 60,
          }}
        >
          {puntos.map((t, i) => {
            const d = r + ((end - r) * i) / Math.max(1, puntos.length);
            return (
              <Enter
                key={i}
                delay={d}
                y={20}
                style={{ display: 'flex', alignItems: 'center', gap: 18 }}
              >
                <div
                  style={{
                    width: 54,
                    height: 54,
                    flex: 'none',
                    borderRadius: 99,
                    background: C.green,
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <Icon name="check" size={32} width={3.5} />
                </div>
                <div
                  style={{
                    fontFamily: FONT,
                    fontSize: v ? 42 : 36,
                    fontWeight: 600,
                    color: C.ink,
                    lineHeight: 1.2,
                  }}
                >
                  {t}
                </div>
              </Enter>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
}

// ---- Cifra: una palabra o número grande, con destello ----

export function Cifra(p: FaseProps) {
  const frame = useCurrentFrame();
  const { v } = useFmt();
  // La fase ya empieza con su palabra: la cifra entra enseguida.
  const at = 4;
  const s = useSpring(at, 9, 160);
  return (
    <AbsoluteFill
      style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: v ? 380 : 90 }}
    >
      <svg
        width={1400}
        height={1400}
        viewBox="-50 -50 100 100"
        style={{
          position: 'absolute',
          top: v ? 160 : -170,
          opacity: 0.35 * s,
          transform: `rotate(${frame * 0.4}deg)`,
        }}
      >
        {Array.from({ length: 18 }, (_, i) => (
          <path
            key={i}
            d="M0 0 L3 -48 L-3 -48 Z"
            fill={C.yellow}
            opacity={0.35}
            transform={`rotate(${i * 20})`}
          />
        ))}
      </svg>
      {p.pill && (
        <Enter delay={at}>
          <Chip tone="glass" size={30}>
            {p.pill}
          </Chip>
        </Enter>
      )}
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: v ? 220 : 240,
          letterSpacing: -6,
          color: C.yellow,
          transform: `scale(${s})`,
          lineHeight: 1,
          margin: '30px 0 20px',
          textShadow: '0 20px 60px rgba(245,196,0,.35)',
        }}
      >
        {p.valor}
      </div>
      {p.sub && (
        <Enter delay={at + 8}>
          <div
            style={{
              fontFamily: FONT,
              fontSize: v ? 52 : 50,
              fontWeight: 600,
              color: C.white,
              textAlign: 'center',
              padding: '0 80px',
            }}
          >
            {p.sub}
          </div>
        </Enter>
      )}
    </AbsoluteFill>
  );
}

// ---- Cierre: la invitación a escribir, el logo y espacio para la pantalla final ----

export function Cierre(p: FaseProps) {
  const frame = useCurrentFrame();
  const { v } = useFmt();
  const logo = useSpring(4, 14);
  const wipe = useLinear(6, 30);
  const btn = useSpring(14, 10, 150);
  const pulse = (frame % 50) / 50;
  return (
    <AbsoluteFill
      style={{
        alignItems: v ? 'center' : 'flex-start',
        justifyContent: 'center',
        padding: v ? '0 80px 400px' : '0 160px 60px',
        textAlign: v ? 'center' : 'left',
      }}
    >
      <div style={{ opacity: logo, clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)` }}>
        <Img
          src={staticFile('brand/alba-logo-horizontal-white.png')}
          style={{ width: v ? 620 : 560 }}
        />
      </div>
      {p.titulo && (
        <Enter delay={10}>
          <div
            style={{
              fontFamily: FONT,
              fontWeight: 700,
              fontSize: v ? 86 : 78,
              letterSpacing: -1.5,
              color: C.white,
              margin: '40px 0 36px',
              lineHeight: 1.08,
              maxWidth: v ? undefined : 820,
            }}
          >
            {p.titulo}
          </div>
        </Enter>
      )}
      <div style={{ position: 'relative', transform: `scale(${btn})` }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 999,
            border: `4px solid ${C.yellow}`,
            transform: `scale(${1 + pulse * 0.25})`,
            opacity: 1 - pulse,
          }}
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            background: C.yellow,
            color: C.ink,
            fontFamily: FONT,
            fontWeight: 700,
            fontSize: v ? 46 : 42,
            padding: v ? '28px 46px' : '24px 42px',
            borderRadius: 999,
          }}
        >
          <Icon name={p.ctaIcono ?? 'chat'} size={v ? 50 : 46} color={C.ink} width={2.4} />
          {p.cta ?? 'Escríbenos por WhatsApp'}
        </div>
      </div>
      <Enter delay={24}>
        <div
          style={{
            fontFamily: FONT,
            fontSize: v ? 40 : 36,
            color: 'rgba(255,255,255,.85)',
            marginTop: 34,
          }}
        >
          albafuturoeducativo.com
        </div>
      </Enter>
    </AbsoluteFill>
  );
}

export const FASES = {
  gancho: Gancho,
  chat: Chat,
  pasos: Pasos,
  lista: Lista,
  app: App,
  pantalla: Captura,
  pregunta: Pregunta,
  cifra: Cifra,
  cierre: Cierre,
} as const;
