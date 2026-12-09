'use client';

/**
 * Un video de YouTube que no carga nada hasta que se toca (6/12): la miniatura y un botón; al
 * pulsarlo, el reproductor de `youtube-nocookie.com`. La portada no paga el peso de YouTube.
 */

import { useState } from 'react';
import { cn } from '@/lib/utils';

export function VideoFacade({
  id,
  title,
  playLabel,
  vertical,
  poster,
}: {
  id: string;
  title: string;
  playLabel: string;
  vertical: boolean;
  /** La miniatura propia; sin ella, la de YouTube. */
  poster?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [thumb, setThumb] = useState(true);
  const frame = cn(
    'relative w-full overflow-hidden rounded-[var(--site-r-card)] bg-[var(--site-navy)]',
    vertical ? 'mx-auto aspect-[9/16] max-w-[20rem]' : 'aspect-video'
  );
  if (playing) {
    return (
      <div className={frame}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 size-full border-0"
        />
      </div>
    );
  }
  return (
    <button type="button" onClick={() => setPlaying(true)} className={cn(frame, 'group block')}>
      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element -- miniatura ya en su tamaño
        <img
          src={poster ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
          alt=""
          loading="lazy"
          onError={() => setThumb(false)}
          className="absolute inset-0 size-full object-cover opacity-90"
        />
      )}
      {/* Sobre la miniatura propia, abajo a la derecha: en el centro tapaba su título. */}
      <span
        className={cn(
          'absolute inset-0 flex',
          poster ? 'items-end justify-end p-2' : 'items-center justify-center'
        )}
      >
        <span className="site-btn site-btn--yellow pointer-events-none">
          <span aria-hidden="true">▶</span>
          {playLabel}
        </span>
      </span>
      <span className="sr-only">{title}</span>
    </button>
  );
}
