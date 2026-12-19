import { Text } from 'react-native';

jest.unmock('expo-router');

// Con el módulo real: dónde cae cada dirección de la app.
const { Stack, router } = jest.requireActual('expo-router');
const { act, renderRouter } = jest.requireActual('expo-router/testing-library');

describe('routes', () => {
  it('opens a chat above the tabs, at the same address as on the web', async () => {
    const app = await renderRouter(
      {
        _layout: () => <Stack />,
        '(equipo)/_layout': () => <Stack />,
        '(equipo)/mensajes/index': () => <Text>bandeja</Text>,
        '(chat)/_layout': () => <Stack />,
        '(chat)/mensajes/[id]': () => <Text>chat</Text>,
      },
      { initialUrl: '/mensajes' }
    );
    expect(app.getByText('bandeja')).toBeTruthy();
    await act(() => router.push('/mensajes/c-1'));
    expect(app.getByText('chat')).toBeTruthy();
    expect(app.getSegments()).toEqual(['(chat)', 'mensajes', '[id]']);
    await act(() => router.back());
    expect(app.getByText('bandeja')).toBeTruthy();
  });

  it('opens a submission inside its tab, and back goes to the list (29/11)', async () => {
    const app = await renderRouter(
      {
        _layout: () => <Stack />,
        '(equipo)/_layout': () => <Stack />,
        '(equipo)/entregas/_layout': () => <Stack />,
        '(equipo)/entregas/index': () => <Text>entregas</Text>,
        '(equipo)/entregas/[cohortId]/[id]': () => <Text>entrega</Text>,
      },
      { initialUrl: '/entregas' }
    );
    await act(() => router.push('/entregas/c-1/s-1'));
    expect(app.getByText('entrega')).toBeTruthy();
    expect(app.getSegments()).toEqual(['(equipo)', 'entregas', '[cohortId]', '[id]']);
    await act(() => router.back());
    expect(app.getByText('entregas')).toBeTruthy();
  });

  it('opens an exam and its attempt above the tabs (18/12)', async () => {
    const app = await renderRouter(
      {
        _layout: () => <Stack />,
        'aprender/_layout': () => <Stack />,
        'aprender/(ruta)/_layout': () => <Stack />,
        'aprender/(ruta)/index': () => <Text>ruta</Text>,
        '(examen)/_layout': () => <Stack />,
        '(examen)/examen/[id]': () => <Text>examen</Text>,
        '(examen)/examen/intento/[id]': () => <Text>intento</Text>,
      },
      { initialUrl: '/aprender' }
    );
    await act(() => router.push('/examen/x-1'));
    expect(app.getByText('examen')).toBeTruthy();
    expect(app.getSegments()).toEqual(['(examen)', 'examen', '[id]']);
    await act(() => router.push('/examen/intento/t-1'));
    expect(app.getSegments()).toEqual(['(examen)', 'examen', 'intento', '[id]']);
  });
});
