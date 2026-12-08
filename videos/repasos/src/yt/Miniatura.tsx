import { AbsoluteFill, Img, staticFile } from 'remotion';
import { C, FONT } from '../theme';
import { useLexend } from '../Video';
import { Fondo, Icon } from './kit';
import { videoFor } from './Youtube';

/** Miniatura de YouTube (1280×720): dos o tres palabras grandes, una en amarillo, y un ícono. */
export function Miniatura({ id }: { id: string }) {
  useLexend();
  const m = videoFor(id)?.miniatura;
  if (!m) return null;
  // Que la línea más larga quepa a la izquierda del ícono.
  const size = Math.min(118, Math.floor(1300 / Math.max(...m.lineas.map((l) => l.length))));
  return (
    <AbsoluteFill>
      <Fondo />
      <Img
        src={staticFile('brand/alba-logo-horizontal-white.png')}
        style={{ position: 'absolute', top: 44, left: 60, width: 250 }}
      />
      <div
        style={{
          position: 'absolute',
          left: 60,
          top: 150,
          width: 780,
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: size,
          lineHeight: 0.98,
          letterSpacing: -4,
          color: C.white,
        }}
      >
        {m.lineas.map((l, i) => (
          <div key={i}>
            {l === m.destacar ? (
              <span
                style={{
                  background: C.yellow,
                  color: C.ink,
                  borderRadius: 18,
                  padding: '0 18px',
                  display: 'inline-block',
                  transform: 'rotate(-2deg)',
                }}
              >
                {l}
              </span>
            ) : (
              l
            )}
          </div>
        ))}
        {m.sub && (
          <div
            style={{
              fontSize: 46,
              fontWeight: 600,
              letterSpacing: 0,
              color: 'rgba(255,255,255,.85)',
              marginTop: 26,
            }}
          >
            {m.sub}
          </div>
        )}
      </div>
      <div
        style={{
          position: 'absolute',
          right: 60,
          top: 190,
          width: 330,
          height: 330,
          borderRadius: 999,
          background: C.yellow,
          display: 'grid',
          placeItems: 'center',
          boxShadow: '0 0 0 26px rgba(245,196,0,.22), 0 40px 80px rgba(0,0,0,.4)',
        }}
      >
        <Icon name={m.icono ?? 'cap'} size={190} color={C.navy} width={1.9} />
      </div>
    </AbsoluteFill>
  );
}
