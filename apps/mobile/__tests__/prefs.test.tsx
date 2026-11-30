import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { PrefsProvider, usePrefs } from '../src/prefs';

function Probe() {
  const { prefs, set } = usePrefs();
  return (
    <Pressable role="button" onPress={() => set({ appearance: 'dark' })}>
      <Text>{`${prefs.appearance}:${String(prefs.transcripts)}`}</Text>
    </Pressable>
  );
}

const show = () =>
  render(
    <PrefsProvider>
      <Probe />
    </PrefsProvider>
  );

afterEach(async () => {
  await SecureStore.deleteItemAsync('alba.prefs');
  jest.clearAllMocks();
});

describe('prefs (30/11)', () => {
  it('starts with the system and closed transcripts', async () => {
    await show();
    expect(await screen.findByText('system:false')).toBeTruthy();
  });

  it('reads what was saved, and keeps a change on the phone', async () => {
    await SecureStore.setItemAsync(
      'alba.prefs',
      JSON.stringify({ appearance: 'light', transcripts: true })
    );
    await show();
    expect(await screen.findByText('light:true')).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByRole('button')));
    expect(screen.getByText('dark:true')).toBeTruthy();
    expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
      'alba.prefs',
      JSON.stringify({ appearance: 'dark', transcripts: true })
    );
  });

  it('ignores what it does not understand', async () => {
    await SecureStore.setItemAsync('alba.prefs', '{"appearance":"sepia"');
    await show();
    expect(await screen.findByText('system:false')).toBeTruthy();
  });
});
