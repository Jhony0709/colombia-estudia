import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@fluxus-ui/native';
import { ApiError } from '../src/api';
import { copy } from '../src/copy';
import { getAccounts, type Account } from '../src/account/api';
import { AccountScreen } from '../src/account/AccountScreen';
import { theme } from '../theme/alba';

jest.mock('../src/account/api', () => ({ getAccounts: jest.fn() }));
const accounts = getAccounts as jest.MockedFunction<typeof getAccounts>;
const t = copy.account;

const account = (over: Partial<Account> = {}): Account => ({
  enrollmentId: 'e-1',
  cohort: { programName: 'Bachillerato', name: 'Cohorte 2026-1' },
  status: 'OVERDUE',
  installments: [
    {
      id: 'i-1',
      position: 1,
      amount: 120000,
      paid: 120000,
      dueOn: '2026-10-01',
      status: 'PAID',
      overdue: false,
      unlocks: [],
    },
    {
      id: 'i-2',
      position: 2,
      amount: 120000,
      paid: 0,
      dueOn: '2026-11-01',
      status: 'OPEN',
      overdue: true,
      unlocks: ['Etapa 2'],
    },
  ],
  payments: [
    {
      id: 'p-1',
      installmentPosition: 1,
      amount: 120000,
      method: 'GATEWAY',
      paidAt: '2026-10-01T15:00:00.000Z',
      confirmedAt: '2026-10-01T15:05:00.000Z',
      voidedAt: null,
    },
  ],
  agreements: [],
  summary: {
    paid: 120000,
    pending: 120000,
    overdue: 120000,
    next: { id: 'i-2', position: 2, amount: 120000, dueOn: '2026-11-01' },
  },
  ...over,
});

async function open() {
  await render(
    <ThemeProvider theme={theme} mode="light">
      <AccountScreen />
    </ThemeProvider>
  );
  await screen.findByText(t.title);
}

beforeEach(() => accounts.mockResolvedValue({ accounts: [account()] }));
afterEach(() => jest.clearAllMocks());

describe('AccountScreen', () => {
  it('says how the account is, with what the server says', async () => {
    await open();
    expect(await screen.findByText(t.statuses.OVERDUE)).toBeTruthy();
    expect(
      screen.getByText(t.nextInstallment(2, '$ 120.000', '1 de noviembre de 2026'))
    ).toBeTruthy();
    expect(screen.getByText(t.opens(2, 'Etapa 2'))).toBeTruthy();
  });

  it('only shows the account: nothing to pay or link to pay in the app (30/11)', async () => {
    await open();
    await screen.findByText(t.statuses.OVERDUE);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText(/pagar|transferencia|link de pago/i)).toBeNull();
  });

  it('says when nothing is left to pay', async () => {
    accounts.mockResolvedValue({
      accounts: [
        account({
          status: 'CURRENT',
          summary: { paid: 240000, pending: 0, overdue: 0, next: null },
        }),
      ],
    });
    await open();
    expect(await screen.findByText(t.allPaid)).toBeTruthy();
  });

  it('says there is no account on a 404', async () => {
    accounts.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'x'));
    await open();
    expect(await screen.findByText(t.empty)).toBeTruthy();
  });

  it('lists the installments and the payments', async () => {
    await open();
    await fireEvent.press(await screen.findByText(t.installments));
    expect(await screen.findByText(t.overdue)).toBeTruthy();
    await fireEvent.press(screen.getByText(t.payments));
    expect(await screen.findByText(t.confirmed)).toBeTruthy();
  });
});
