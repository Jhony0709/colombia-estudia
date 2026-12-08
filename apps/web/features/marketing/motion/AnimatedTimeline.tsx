import type { ReactNode } from 'react';

/**
 * La línea de «Así funciona» (escritorio): se dibuja con el scroll y cada paso se activa cuando
 * la línea llega a su punto. Desde el 6/12 es CSS (`animation-timeline`, `site.css`, «La línea del
 * proceso»), sin JavaScript: de su borde de arriba al 85 % de la pantalla a su borde de abajo al
 * 55 %, como antes. Donde el navegador no lo admite, o con movimiento reducido, se ve dibujada.
 */

const DOT_X = ['left-[16.667%]', 'left-1/2', 'left-[83.333%]'] as const;
const DOT_Y = ['top-[62px]', 'top-[30px]', 'top-[66px]'] as const;

export function AnimatedTimeline({ children }: { children: ReactNode }) {
  return (
    <div className="site-timeline relative mt-10 lg:mt-14">
      <div aria-hidden="true" className="relative hidden h-[112px] lg:block">
        <svg
          viewBox="0 0 1200 112"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          focusable="false"
        >
          <path
            className="site-timeline-path"
            d="M0 92C90 92 120 62 200 62C350 62 450 30 600 30C750 30 850 66 1000 66C1090 66 1140 44 1200 40"
            fill="none"
            stroke="var(--site-blue)"
            strokeWidth="2.5"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
          />
        </svg>
        {DOT_X.map((x, i) => (
          <span
            key={x}
            data-dot={i + 1}
            className={`site-timeline-dot absolute -translate-x-1/2 -translate-y-1/2 ${x} ${DOT_Y[i]}`}
          />
        ))}
      </div>
      {children}
    </div>
  );
}
