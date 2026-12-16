import { fireEvent, render, screen } from '@testing-library/react-native';
import { openBrowserAsync } from 'expo-web-browser';
import { ThemeProvider } from '@fluxus-ui/native';
import { request } from '../src/api';
import { copy } from '../src/copy';
import { CertificatesScreen } from '../src/certificates/CertificatesScreen';
import { theme } from '../theme/alba';

jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), request: jest.fn() }));
const call = request as jest.MockedFunction<typeof request>;
const t = copy.certificates;

async function open() {
  await render(
    <ThemeProvider theme={theme} mode="light">
      <CertificatesScreen />
    </ThemeProvider>
  );
}

afterEach(() => jest.clearAllMocks());
// Los trámites van por su lado (15/12): en estas pruebas, ninguno.
const certificates = (list: unknown[]) =>
  call.mockImplementation(
    (path: string) => Promise.resolve(path === '/api/learn/service-requests' ? [] : list) as never
  );

describe('CertificatesScreen', () => {
  it('lists them and opens the public page of one', async () => {
    certificates([
      {
        id: 'c-1',
        code: 'K7M2Q9',
        kind: 'MODULE',
        moduleName: 'Etapa 1',
        programName: 'Bachillerato',
        issuedAt: '2026-11-01T15:00:00.000Z',
        revokedAt: null,
      },
      {
        id: 'c-2',
        code: 'P4X8T3',
        kind: 'PROGRAM',
        moduleName: null,
        programName: 'Inglés',
        issuedAt: '2026-10-01T15:00:00.000Z',
        revokedAt: '2026-10-05T15:00:00.000Z',
      },
    ]);
    await open();
    expect(call).toHaveBeenCalledWith('/api/learn/certificates');
    await fireEvent.press(await screen.findByText('Etapa 1'));
    expect(openBrowserAsync).toHaveBeenCalledWith(
      'https://albafuturoeducativo.com/certificado/K7M2Q9'
    );
    expect(screen.getByText(t.revoked)).toBeTruthy();
  });

  it('says when there are none', async () => {
    certificates([]);
    await open();
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });

  it('offers to retry when it cannot load', async () => {
    call.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([]);
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: copy.retry }));
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });
});

describe('CertificatesScreen: trámites (15/12)', () => {
  const answer = (procedures: unknown) => (path: string) =>
    Promise.resolve(path === '/api/learn/service-requests' ? procedures : []) as never;

  it('los muestra para consultar, con su código y sin botón de pago', async () => {
    call.mockImplementation(
      answer([
        {
          id: 'r-1',
          code: 'SOL-0007',
          kind: 'STUDY_CERTIFICATE',
          status: 'AWAITING_PAYMENT',
          amount: 11000,
          payable: true,
          pending: 11000,
          expiresAt: '2026-12-29',
          createdAt: '2026-12-14T15:00:00.000Z',
          cancelReason: null,
        },
        {
          id: 'r-2',
          code: 'SOL-0003',
          kind: 'GRADUATION',
          status: 'CANCELLED',
          amount: 350000,
          payable: true,
          pending: 0,
          expiresAt: null,
          createdAt: '2026-11-01T15:00:00.000Z',
          cancelReason: 'Sin pago en 15 días',
        },
      ])
    );
    await open();
    expect(await screen.findByText('Certificado de estudios · SOL-0007')).toBeTruthy();
    expect(screen.getByText(/Pendiente: \$11\.000, hasta el 29 de diciembre de 2026/)).toBeTruthy();
    expect(screen.getByText('Se canceló: Sin pago en 15 días.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /pagar/i })).toBeNull();
  });

  it('si no se pueden leer, las constancias se ven igual', async () => {
    call.mockImplementation((path: string) =>
      path === '/api/learn/service-requests'
        ? (Promise.reject(new Error('405')) as never)
        : (Promise.resolve([]) as never)
    );
    await open();
    expect(await screen.findByText(t.empty)).toBeTruthy();
    expect(screen.queryByText(t.procedures.title)).toBeNull();
  });
});
