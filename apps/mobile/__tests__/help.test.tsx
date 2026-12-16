import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@fluxus-ui/native';
import { useScrollHide } from '@fluxus-ui/native/screen';
import { getProfile } from '../src/account/profileApi';
import { copy } from '../src/copy';
import { forgetSupport } from '../src/support';
import { theme } from '../theme/alba';

const { HelpAction, helpLink } = jest.requireActual('../src/ui/help');

jest.mock('../src/account/profileApi', () => ({ getProfile: jest.fn() }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function Harness() {
  const hide = useScrollHide();
  return <HelpAction scroller={hide} />;
}

beforeEach(() => {
  forgetSupport();
  jest.mocked(getProfile).mockReset();
});

describe('helpLink (14/12)', () => {
  it('WhatsApp con solo dígitos y el mensaje escrito; sin teléfono, el correo', () => {
    expect(helpLink({ phone: '+57 300 999 8877', email: 'hola@alba.co' }, 'Laura')).toEqual({
      href: `https://wa.me/573009998877?text=${encodeURIComponent(copy.help.message('Laura'))}`,
      whatsapp: true,
    });
    expect(helpLink({ phone: '123', email: 'hola@alba.co' }, null)?.href).toMatch(
      /^mailto:hola@alba\.co\?body=/
    );
    expect(helpLink({ phone: null, email: null }, null)).toBeNull();
  });
});

it('pide el contacto una vez y abre WhatsApp con su nombre', async () => {
  jest.mocked(getProfile).mockResolvedValue({
    person: { givenName: 'Laura' },
    support: { phone: '573009998877', email: null },
  } as never);
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider theme={theme} mode="light">
        <Harness />
      </ThemeProvider>
    </SafeAreaProvider>
  );
  const button = await screen.findByRole('link', { name: copy.help.whatsapp });
  await act(async () => fireEvent.press(button));
  expect(open).toHaveBeenCalledWith(
    expect.stringMatching(/^https:\/\/wa\.me\/573009998877\?text=/)
  );
  expect(getProfile).toHaveBeenCalledTimes(1);
});

it('sin contacto no pinta nada', async () => {
  jest.mocked(getProfile).mockResolvedValue({
    person: { givenName: 'Laura' },
    support: { phone: null, email: null },
  } as never);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider theme={theme} mode="light">
        <Harness />
      </ThemeProvider>
    </SafeAreaProvider>
  );
  await act(async () => undefined);
  expect(screen.queryByTestId('help-action')).toBeNull();
});

it('al cerrar sesión se olvida el contacto: el nombre era de quien salió', async () => {
  const { loadSupport } = jest.requireActual('../src/support');
  jest.mocked(getProfile).mockResolvedValue({
    person: { givenName: 'Laura' },
    support: { phone: null, email: 'hola@alba.co' },
  } as never);
  await loadSupport();
  await loadSupport();
  expect(getProfile).toHaveBeenCalledTimes(1);
  const { signOut } = jest.requireActual('../src/session');
  await signOut();
  await loadSupport();
  expect(getProfile).toHaveBeenCalledTimes(2);
});
