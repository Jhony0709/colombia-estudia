import { router } from 'expo-router';
import { openBrowser } from './ui/browser';
import { openWeb } from './ui/WebLink';

// Las rutas de la web que la app ya tiene; se añaden con cada pantalla de M2.
const IN_APP: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^\/aprender\/?$/, () => '/aprender'],
  [/^\/aprender\/tema\/([^/?#]+)$/, (m) => `/aprender/tema/${m[1]}`],
  // Los exámenes (18/12): encima de las pestañas, en `/examen`.
  [/^\/aprender\/examen\/([^/?#]+)\/intento\/([^/?#]+)$/, (m) => `/examen/intento/${m[2]}`],
  [/^\/aprender\/examen\/([^/?#]+)$/, (m) => `/examen/${m[1]}`],
  [/^\/aprender\/notificaciones\/?$/, () => '/aprender/notificaciones'],
  // Mi cuenta de la web es la pestaña Pagos de la app (30/11).
  [/^\/aprender\/mi-cuenta\/?$/, () => '/aprender/pagos'],
  [/^\/aprender\/certificados\/?$/, () => '/aprender/certificados'],
  [/^\/mensajes\/([^/?#]+)$/, (m) => `/mensajes/${m[1]}`],
  // Con o sin `?seccion=` (el aviso de trámites lleva `?seccion=tramites`).
  [/^\/solicitudes\/?(?:\?.*)?$/, () => '/solicitudes'],
  // El aviso de una entrega (29/11): la abre si trae `actividad`, si no la bandeja.
  [
    /^\/cohortes\/([^/?#]+)\/actividades\/?(?:\?(.*))?$/,
    (m) => {
      const id = (m[2] ?? '').match(/(?:^|&)actividad=([^&#]+)/)?.[1];
      return id ? `/entregas/${m[1]}/${id}` : '/entregas';
    },
  ],
];

/** Un `href` del servidor: en la app si la tiene, si no en el navegador de la app. */
export function follow(href: string): void | Promise<unknown> {
  if (/^https?:\/\//.test(href)) return openBrowser(href);
  for (const [pattern, to] of IN_APP) {
    const match = href.match(pattern);
    if (match) return router.push(to(match));
  }
  return openWeb(href);
}
