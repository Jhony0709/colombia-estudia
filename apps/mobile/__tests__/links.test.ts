import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { follow } from '../src/links';

afterEach(() => jest.clearAllMocks());

describe('follow', () => {
  it.each([
    ['/aprender', '/aprender'],
    ['/aprender/tema/a-1', '/aprender/tema/a-1'],
    ['/aprender/notificaciones', '/aprender/notificaciones'],
    ['/aprender/mi-cuenta', '/aprender/pagos'],
    ['/aprender/certificados', '/aprender/certificados'],
    ['/mensajes/c-1', '/mensajes/c-1'],
    ['/solicitudes', '/solicitudes'],
    ['/solicitudes?seccion=tramites', '/solicitudes'],
    ['/cohortes/c-1/actividades?estado=SUBMITTED&actividad=s-1', '/entregas/c-1/s-1'],
    ['/cohortes/c-1/actividades', '/entregas'],
  ])('opens %s in the app', async (href, to) => {
    await follow(href);
    expect(router.push).toHaveBeenCalledWith(to);
    expect(openBrowserAsync).not.toHaveBeenCalled();
  });

  it.each([
    ['/aprender/biblioteca', 'https://albafuturoeducativo.com/aprender/biblioteca'],
    // La pestaña Calendario está oculta (1/12): su aviso se abre en la web.
    ['/aprender/calendario', 'https://albafuturoeducativo.com/aprender/calendario'],
    ['/aprender/tema/a-1?pago=1', 'https://albafuturoeducativo.com/aprender/tema/a-1?pago=1'],
    ['https://vimeo.com/1', 'https://vimeo.com/1'],
  ])('opens %s on the web', async (href, url) => {
    await follow(href);
    expect(openBrowserAsync).toHaveBeenCalledWith(url);
    expect(router.push).not.toHaveBeenCalled();
  });
});
