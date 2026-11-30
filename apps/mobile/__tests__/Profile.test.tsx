import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { ThemeProvider } from '@fluxus-ui/native';
import { getProfile, type Profile } from '../src/account/profileApi';
import { phoneText, ProfileScreen } from '../src/account/Profile';
import { copy } from '../src/copy';
import { PrefsProvider } from '../src/prefs';
import { recover } from '../src/session';
import { theme } from '../theme/alba';

jest.mock('../src/account/profileApi', () => ({ getProfile: jest.fn() }));
jest.mock('../src/session', () => ({
  ...jest.requireActual('../src/session'),
  recover: jest.fn(async () => ({ message: 'ok' })),
}));
const mockSignOut = jest.fn();
jest.mock('../src/SessionProvider', () => ({
  useSession: () => ({
    signOut: mockSignOut,
    state: { kind: 'in', me: { person: { givenName: 'Laura', familyName: 'Gómez' } } },
  }),
}));

const t = copy.profile;
const profile = (over: Partial<Profile['person']> = {}): Profile => ({
  person: {
    code: 'PER-0142',
    givenName: 'Laura',
    familyName: 'Gómez',
    documentType: 'CC',
    documentLast4: '4521',
    birthDate: '1990-03-14',
    email: 'laura@correo.com',
    phone: '573001112233',
    ...over,
  },
  enrollments: [
    {
      id: 'e-1',
      programName: 'Bachillerato por ciclos',
      cohortName: 'C5-2026-03',
      status: 'ACTIVE',
      accessUntil: '2099-06-30',
    },
  ],
  support: { phone: '573009998877', email: 'hola@alba.co' },
});

async function open() {
  await render(
    <PrefsProvider>
      <ThemeProvider theme={theme} mode="light">
        <ProfileScreen />
      </ThemeProvider>
    </PrefsProvider>
  );
  await screen.findByText('Bachillerato por ciclos');
}

beforeEach(() => (getProfile as jest.Mock).mockResolvedValue(profile()));
afterEach(async () => {
  await SecureStore.deleteItemAsync('alba.prefs');
  jest.clearAllMocks();
});

describe('ProfileScreen (30/11)', () => {
  it('says who it is, the program and until when', async () => {
    await open();
    expect(screen.getByRole('heading', { name: 'Laura Gómez' })).toBeTruthy();
    expect(screen.getByText(t.student('PER-0142'))).toBeTruthy();
    expect(screen.getByText(t.statuses.ACTIVE)).toBeTruthy();
    expect(screen.getByText('C5-2026-03')).toBeTruthy();
    expect(screen.getByText(/^Acceso hasta el 30 de junio de 2099$/)).toBeTruthy();
  });

  it('shows the data, the document only by its last digits', async () => {
    await open();
    expect(screen.getByText(t.documentValue('CC', '4521'))).toBeTruthy();
    expect(screen.getByText('laura@correo.com')).toBeTruthy();
    expect(screen.getByText('+57 300 111 2233')).toBeTruthy();
  });

  it('says what is missing, and writes to the institution when something is wrong', async () => {
    (getProfile as jest.Mock).mockResolvedValue(profile({ birthDate: null, phone: null }));
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await open();
    expect(screen.getAllByText(t.missing)).toHaveLength(2);
    await fireEvent.press(screen.getByRole('link', { name: t.wrong }));
    expect(openURL).toHaveBeenCalledWith('https://wa.me/573009998877');
  });

  it('opens the certificates, sends the link to change the password and signs out', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: copy.learn.certificates }));
    expect(router.push).toHaveBeenCalledWith('/aprender/certificados');
    await fireEvent.press(screen.getByRole('button', { name: t.changePassword }));
    expect(recover).toHaveBeenCalledWith('laura@correo.com');
    expect(await screen.findByText(t.passwordSent('laura@correo.com'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: copy.signOut }));
    expect(mockSignOut).toHaveBeenCalled();
  });

  it('keeps the appearance and the transcripts on the phone', async () => {
    await open();
    await act(async () =>
      fireEvent.press(screen.getByRole('radio', { name: new RegExp(t.appearances.dark) }))
    );
    await act(async () =>
      fireEvent.press(screen.getByRole('switch', { name: new RegExp(t.transcripts) }))
    );
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
      'alba.prefs',
      JSON.stringify({ appearance: 'dark', transcripts: true })
    );
  });

  it('writes a Colombian phone in groups, anything else as it comes', () => {
    expect(phoneText('573001112233')).toBe('+57 300 111 2233');
    expect(phoneText('+34 600 000 000')).toBe('+34 600 000 000');
  });
});
