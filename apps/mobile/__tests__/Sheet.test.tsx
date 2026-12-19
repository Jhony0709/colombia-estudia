import { act, render, screen } from '@testing-library/react-native';
import { DeviceEventEmitter, Platform, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@fluxus-ui/native';
import { Sheet } from '../src/ui/Sheet';
import { theme } from '../theme/alba';

/** La raya de abajo del cuerpo de la hoja: su padding cuenta el área segura o el teclado. */
function bottomOf(id: string) {
  let node = screen.getByTestId(id).parent;
  while (node && StyleSheet.flatten(node.props.style)?.paddingBottom === undefined) {
    node = node.parent;
  }
  return StyleSheet.flatten(node?.props.style).paddingBottom as number;
}

async function show() {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}
    >
      <ThemeProvider theme={theme} mode="light">
        <Sheet open onClose={() => undefined} title="Ficha">
          <Text testID="inside">Hola</Text>
        </Sheet>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('Sheet (19/12)', () => {
  it('su asa dice «Cerrar» y lo de abajo queda sobre la raya de inicio', async () => {
    await show();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeTruthy();
    expect(bottomOf('inside')).toBe(theme.size['space.4'] + 34);
  });

  it('con el teclado abierto, lo de abajo sube sobre el teclado y baja al cerrarlo', async () => {
    await show();
    const rest = bottomOf('inside');
    const [open, close] =
      Platform.OS === 'ios'
        ? ['keyboardWillShow', 'keyboardWillHide']
        : ['keyboardDidShow', 'keyboardDidHide'];
    await act(async () =>
      DeviceEventEmitter.emit(open, {
        endCoordinates: { screenX: 0, screenY: 508, width: 390, height: 336 },
      })
    );
    expect(bottomOf('inside')).toBe(theme.size['space.4'] + 336);
    await act(async () => DeviceEventEmitter.emit(close, {}));
    expect(bottomOf('inside')).toBe(rest);
  });
});
