'use client';

/**
 * «Explícame» sobre la foto del hero (17/12, Kris: que el video sea lo primero que vean): el botón
 * abre el video «Así funciona ALBA» en un diálogo; YouTube no carga hasta pulsarlo.
 */

import { useRef, useState } from 'react';
import { Play, X } from '@/components/atoms/icon';

export function HeroExplainer({
  id,
  label,
  title,
  close,
}: {
  id: string;
  label: string;
  title: string;
  close: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="site-btn site-btn--yellow site-hero-explain"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
          (window as { dataLayer?: object[] }).dataLayer?.push({ event: 'video_explicame' });
        }}
      >
        <Play aria-hidden="true" className="size-5" />
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        className="site-video-dialog"
        onClose={() => setOpen(false)}
      >
        <div className="site-video-dialog-frame">
          {open && (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
              title={title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 size-full border-0"
            />
          )}
        </div>
        <button
          type="button"
          className="site-video-dialog-close"
          aria-label={close}
          onClick={() => dialog.current?.close()}
        >
          <X aria-hidden="true" className="size-6" />
        </button>
      </dialog>
    </>
  );
}
