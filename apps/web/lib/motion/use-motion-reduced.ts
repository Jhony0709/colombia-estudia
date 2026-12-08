'use client';

/**
 * ¿Movimiento reducido? Del sistema (`prefers-reduced-motion`) o de la plataforma
 * (`html[data-motion="reduced"]`, 6/10). Para lo que se anima con JS: el CSS ya lo corta la
 * regla global de `globals.css`.
 */

import { useEffect, useState } from 'react';

export function useMotionReduced(): boolean {
  const [system, setSystem] = useState(false);
  const [platform, setPlatform] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setSystem(query.matches);
    change();
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const read = () => setPlatform(html.dataset.motion === 'reduced');
    read();
    const observer = new MutationObserver(read);
    observer.observe(html, { attributes: true, attributeFilter: ['data-motion'] });
    return () => observer.disconnect();
  }, []);

  return system || platform;
}
