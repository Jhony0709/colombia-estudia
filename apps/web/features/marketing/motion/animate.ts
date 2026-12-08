/**
 * Lo que hacía la librería `motion` en la portada, con lo del navegador (fase 6 de
 * plan/14-fluxus-web.md): `el.animate` (WAAPI) con los fotogramas de `keyframes.ts`,
 * `IntersectionObserver` para «al entrar en pantalla» y el avance de una sección con el scroll.
 */

type Value = number | string;
export type Frames = Partial<
  Record<
    'opacity' | 'x' | 'y' | 'scale' | 'scaleX' | 'clipPath' | 'strokeDashoffset',
    ReadonlyArray<Value>
  >
>;

const bezier = (curve: readonly number[]) => `cubic-bezier(${curve.join(',')})`;

function toKeyframes(frames: Frames): Keyframe[] {
  const length = Math.max(...Object.values(frames).map((v) => v?.length ?? 0));
  return Array.from({ length }, (_, i) => {
    const at = (v?: ReadonlyArray<Value>) => (v ? v[Math.min(i, v.length - 1)] : undefined);
    const frame: Keyframe = {};
    const opacity = at(frames.opacity);
    if (opacity !== undefined) frame.opacity = Number(opacity);
    const transform = [
      at(frames.x) !== undefined ? `translateX(${at(frames.x)}px)` : '',
      at(frames.y) !== undefined ? `translateY(${at(frames.y)}px)` : '',
      at(frames.scale) !== undefined ? `scale(${at(frames.scale)})` : '',
      at(frames.scaleX) !== undefined ? `scaleX(${at(frames.scaleX)})` : '',
    ].filter(Boolean);
    if (transform.length) frame.transform = transform.join(' ');
    const clip = at(frames.clipPath);
    if (clip !== undefined) frame.clipPath = String(clip);
    const dash = at(frames.strokeDashoffset);
    if (dash !== undefined) frame.strokeDashoffset = String(dash);
    return frame;
  });
}

/** En segundos, como estaban los tokens. Se resuelve al terminar (o enseguida, sin WAAPI). */
export function play(
  el: Element,
  frames: Frames,
  { duration, delay = 0, ease }: { duration: number; delay?: number; ease: readonly number[] }
): Promise<void> {
  if (typeof el.animate !== 'function') return Promise.resolve();
  const animation = el.animate(toKeyframes(frames), {
    duration: duration * 1000,
    delay: delay * 1000,
    easing: bezier(ease),
    // El primer fotograma durante el retardo; al terminar, lo que diga el CSS.
    fill: 'backwards',
  });
  return new Promise((resolve) => {
    animation.onfinish = () => resolve();
    animation.oncancel = () => resolve();
  });
}

/** Una vez, con `amount` (0–1) del elemento a la vista. Devuelve cómo dejar de mirar. */
export function whenVisible(el: Element, amount: number, run: () => void): () => void {
  if (!('IntersectionObserver' in window)) {
    run();
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting && e.intersectionRatio >= amount)) return;
      observer.disconnect();
      run();
    },
    { threshold: amount }
  );
  observer.observe(el);
  return () => observer.disconnect();
}

/** Avance 0–1 de `target` con el scroll, un fotograma a la vez. `measure` lo calcula del rectángulo. */
export function onScrollProgress(
  target: Element,
  measure: (rect: DOMRect, viewport: number) => number,
  onProgress: (progress: number) => void
): () => void {
  let frame = 0;
  const update = () => {
    frame = 0;
    const p = measure(target.getBoundingClientRect(), window.innerHeight);
    onProgress(Math.min(1, Math.max(0, p)));
  };
  const request = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  update();
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', request);
    window.removeEventListener('resize', request);
  };
}
