import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { openBrowserAsync } from 'expo-web-browser';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, ToastProvider } from '@fluxus-ui/native';
import { copy } from '../src/copy';
import { deleteDocument, documentUrl, listDocuments, uploadDocument } from '../src/documents/api';
import { DocumentsScreen } from '../src/documents/DocumentsScreen';
import { choosePdf } from '../src/learn/pick';
import { prepare } from '../src/learn/submit';
import { theme } from '../theme/alba';

jest.mock('../src/documents/api', () => ({
  ...jest.requireActual('../src/documents/api'),
  listDocuments: jest.fn(),
  documentUrl: jest.fn(),
  deleteDocument: jest.fn(),
  uploadDocument: jest.fn(),
}));
jest.mock('../src/learn/submit', () => ({
  ...jest.requireActual('../src/learn/submit'),
  prepare: jest.fn(),
}));
jest.mock('../src/learn/pick', () => ({
  takePhoto: jest.fn(),
  choosePhotos: jest.fn(),
  choosePdf: jest.fn(),
}));
jest.mock('../src/SessionProvider', () => ({
  useSession: () => ({
    state: { kind: 'in', me: { person: { id: 'per-1', givenName: 'Laura' } } },
  }),
}));

const t = copy.documents;
const DOC = {
  id: 'd-1',
  kind: 'DIPLOMA' as const,
  name: 'Diploma',
  createdAt: '2026-12-14T15:00:00.000Z',
  uploadedBy: 'Marta Gil',
  mimeType: 'application/pdf',
};

async function open() {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider theme={theme} mode="light">
        <ToastProvider>
          <DocumentsScreen />
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

beforeEach(() => jest.clearAllMocks());

describe('DocumentsScreen (15/12)', () => {
  it('lista los suyos y abre uno con la URL firmada', async () => {
    jest.mocked(listDocuments).mockResolvedValue([DOC]);
    jest.mocked(documentUrl).mockResolvedValue('https://storage.test/signed/d.pdf');
    await open();
    expect(listDocuments).toHaveBeenCalledWith('per-1');
    expect(
      await screen.findByText(/Diploma o acta de grado · .* · lo subió Marta Gil/)
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Diploma'));
    await fireEvent.press(await screen.findByText(t.open));
    expect(documentUrl).toHaveBeenCalledWith('d-1');
    expect(openBrowserAsync).toHaveBeenCalledWith('https://storage.test/signed/d.pdf');
  });

  it('borrar pide confirmación', async () => {
    jest.mocked(listDocuments).mockResolvedValue([DOC]);
    jest.mocked(deleteDocument).mockResolvedValue(undefined);
    await open();
    await fireEvent.press(await screen.findByText('Diploma'));
    await fireEvent.press(await screen.findByText(t.delete));
    expect(await screen.findByText(t.deleteConfirm)).toBeTruthy();
    expect(deleteDocument).not.toHaveBeenCalled();
    const buttons = screen.getAllByRole('button', { name: t.delete });
    await act(async () => fireEvent.press(buttons[buttons.length - 1]!));
    expect(deleteDocument).toHaveBeenCalledWith('d-1');
  });

  it('sube un PDF con el tipo y el nombre del archivo', async () => {
    jest.mocked(listDocuments).mockResolvedValue([]);
    jest.mocked(choosePdf).mockResolvedValue({
      kind: 'pdf',
      uri: 'file:///notas.pdf',
      name: 'notas 2019.pdf',
      size: 1000,
    });
    const file = {
      kind: 'file',
      uri: 'file:///notas.pdf',
      name: 'notas 2019.pdf',
      size: 1000,
      mimeType: 'application/pdf',
    } as const;
    jest.mocked(prepare).mockResolvedValue(file);
    jest.mocked(uploadDocument).mockResolvedValue(DOC);
    await open();
    expect(await screen.findByText(t.empty)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t.choosePdf }));
    const options = await screen.findAllByRole('button', { name: t.choosePdf });
    await act(async () => fireEvent.press(options[options.length - 1]!));
    expect(screen.getByDisplayValue('notas 2019')).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByRole('button', { name: t.upload })));
    expect(uploadDocument).toHaveBeenCalledWith('per-1', file, 'GRADE_CERTIFICATE', 'notas 2019');
  });

  it('más de 20 MB no se sube', async () => {
    jest.mocked(listDocuments).mockResolvedValue([]);
    jest
      .mocked(choosePdf)
      .mockResolvedValue({ kind: 'pdf', uri: 'f', name: 'grande.pdf', size: 1 });
    jest.mocked(prepare).mockResolvedValue({
      kind: 'file',
      uri: 'f',
      name: 'grande.pdf',
      size: 25 * 1024 * 1024,
      mimeType: 'application/pdf',
    });
    await open();
    await screen.findByText(t.empty);
    await fireEvent.press(screen.getByRole('button', { name: t.choosePdf }));
    const options = await screen.findAllByRole('button', { name: t.choosePdf });
    await act(async () => fireEvent.press(options[options.length - 1]!));
    await act(async () => fireEvent.press(screen.getByRole('button', { name: t.upload })));
    expect(await screen.findByText(t.tooBig('25,0'))).toBeTruthy();
    expect(uploadDocument).not.toHaveBeenCalled();
  });
});
