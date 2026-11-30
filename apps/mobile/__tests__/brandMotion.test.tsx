import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';
import { ThemeProvider } from '@fluxus-ui/native';
import { BrandHeader, BrandProgress } from '../src/ui/brand';
import { Celebration, forgetPlayed } from '../src/ui/brandMotion';
import { theme } from '../theme/alba';

// El matcher que trae `setUpTests` de Reanimated (jest.setup.js), sin tipos en este programa.
declare global {
  namespace jest {
    interface Matchers<R> {
      toHaveAnimatedStyle(style: Record<string, unknown>): R;
    }
  }
}

// Aquí sí se mueve; en el resto de las pruebas, no (jest.setup.js).
let mockQuiet = false;
jest.mock('../src/ui/quiet', () => ({ useQuiet: () => mockQuiet }));
const mockFeel = jest.fn();
jest.mock('@fluxus-ui/native', () => ({
  ...jest.requireActual('@fluxus-ui/native'),
  feel: (kind: string) => mockFeel(kind),
}));

const show = (node: React.ReactNode) =>
  render(
    <ThemeProvider theme={theme} mode="light">
      {node}
    </ThemeProvider>
  );

beforeEach(() => {
  jest.useFakeTimers();
  // Sin velo: en Android el título solo aparece y sube.
  jest.replaceProperty(Platform, 'OS', 'android');
  mockQuiet = false;
  forgetPlayed();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const settle = () => act(() => jest.advanceTimersByTime(1200));

describe('brand motion (30/11)', () => {
  it('brings the title in once, and the bar fills to its value', async () => {
    await show(
      <BrandHeader title="Hola, Laura" motionKey="ruta">
        <BrandProgress value={6} max={12} text="6 de 12" label="Avance" />
      </BrandHeader>
    );
    expect(screen.getAllByTestId('brand-blur-in')[0]).toHaveAnimatedStyle({ opacity: 0 });
    expect(screen.getByTestId('brand-progress-fill')).toHaveAnimatedStyle({ width: '0%' });
    await settle();
    expect(screen.getAllByTestId('brand-blur-in')[0]).toHaveAnimatedStyle({ opacity: 1 });
    expect(screen.getByTestId('brand-progress-fill')).toHaveAnimatedStyle({ width: '50%' });
  });

  it('stays still the second time in a session', async () => {
    await show(<BrandHeader key="a" title="Pagos" motionKey="pagos" />);
    await settle();
    // Otra vez la misma pantalla, montada de nuevo.
    await screen.rerender(
      <ThemeProvider theme={theme} mode="light">
        <BrandHeader key="b" title="Pagos" motionKey="pagos" />
      </ThemeProvider>
    );
    expect(screen.getByTestId('brand-blur-in')).toHaveAnimatedStyle({ opacity: 1 });
  });

  it('stays still with reduced motion', async () => {
    mockQuiet = true;
    await show(<BrandHeader title="Perfil" motionKey="perfil" />);
    expect(screen.getByTestId('brand-blur-in')).toHaveAnimatedStyle({ opacity: 1 });
  });

  it('celebrates a lesson done: it vibrates and says it', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await show(<Celebration title="¡Tema completado!" body="Ya puedes seguir." />);
    expect(mockFeel).toHaveBeenCalledWith('success');
    expect(announce).toHaveBeenCalledWith('¡Tema completado!. Ya puedes seguir.');
    expect(screen.getByLabelText('¡Tema completado!. Ya puedes seguir.')).toBeTruthy();
  });
});
