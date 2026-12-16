import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@fluxus-ui/native';
import { ApiError } from '../src/api';
import { copy } from '../src/copy';
import { contact, listInactive, type InactiveStudent } from '../src/followup/api';
import { FollowUp } from '../src/followup/FollowUp';
import { theme } from '../theme/alba';

jest.mock('../src/followup/api', () => ({
  listInactive: jest.fn(),
  contact: jest.fn(async () => undefined),
}));
const list = jest.mocked(listInactive);
const t = copy.followUp;

const row = (over: Partial<InactiveStudent> = {}): InactiveStudent => ({
  enrollmentId: 'e-1',
  personId: 'p-1',
  name: 'Ana Ruiz',
  programName: 'Bachillerato',
  cohortCode: 'B-01',
  programs: [{ programName: 'Bachillerato', cohortCode: 'B-01' }],
  isMinor: false,
  lastActivityAt: '2026-12-10T15:00:00.000Z',
  days: 5,
  hasEmail: true,
  hasWhatsapp: true,
  lastContact: null,
  ...over,
});

async function open() {
  await render(
    <ThemeProvider theme={theme} mode="light">
      <FollowUp />
    </ThemeProvider>
  );
}

afterEach(() => jest.clearAllMocks());

describe('FollowUp (15/12)', () => {
  it('agrupa por tramo y escribe por WhatsApp', async () => {
    list.mockResolvedValue({
      rows: [
        row(),
        row({
          enrollmentId: 'e-2',
          personId: 'p-2',
          name: 'Luis Gil',
          days: 20,
          lastActivityAt: null,
          programs: [
            { programName: 'Bachillerato', cohortCode: 'B-02' },
            { programName: 'Inglés', cohortCode: 'I-01' },
          ],
        }),
      ],
      total: 2,
      mail: true,
      whatsapp: true,
    });
    await open();
    expect(await screen.findByText(`${t.bucket.recent} · ${t.count(1)}`)).toBeTruthy();
    expect(screen.getByText(`${t.bucket.long} · ${t.count(1)}`)).toBeTruthy();
    expect(screen.getByText(t.never)).toBeTruthy();
    // Una tarjeta por persona con todos sus programas.
    expect(screen.getByText('Inglés · I-01')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t.label('WhatsApp', 'Ana Ruiz') }));
    expect(contact).toHaveBeenCalledWith('e-1', 'whatsapp');
    expect(await screen.findByText(t.sent('Ana Ruiz', 'WhatsApp'))).toBeTruthy();
  });

  it('sin plantilla ni correo, los botones no se pueden pulsar y dice por qué', async () => {
    list.mockResolvedValue({
      rows: [row({ hasEmail: false })],
      total: 1,
      mail: true,
      whatsapp: false,
    });
    await open();
    const whatsapp = await screen.findByRole('button', { name: t.label('WhatsApp', 'Ana Ruiz') });
    expect(whatsapp.props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(t.templateOff)).toBeTruthy();
    expect(screen.getByText(t.noEmail)).toBeTruthy();
  });

  it('un CONFLICT dice el motivo del servidor', async () => {
    list.mockResolvedValue({ rows: [row()], total: 1, mail: true, whatsapp: true });
    jest
      .mocked(contact)
      .mockRejectedValueOnce(new ApiError(409, 'CONFLICT', 'Ya se le escribió hoy por este medio'));
    await open();
    await fireEvent.press(
      await screen.findByRole('button', { name: t.label('correo', 'Ana Ruiz') })
    );
    expect(await screen.findByText('Ya se le escribió hoy por este medio')).toBeTruthy();
  });

  it('nadie inactivo', async () => {
    list.mockResolvedValue({ rows: [], total: 0, mail: true, whatsapp: true });
    await open();
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });
});
