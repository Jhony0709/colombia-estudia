import { fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, ToastProvider } from '@fluxus-ui/native';
import { ApiError } from '../src/api';
import { copy } from '../src/copy';
import {
  getSubmission,
  listSubmissions,
  reviewSubmission,
  type SubmissionDetail,
  type SubmissionRow,
} from '../src/submissions/api';
import { Review } from '../src/submissions/Review';
import { SubmissionsInbox } from '../src/submissions/SubmissionsInbox';
import { theme } from '../theme/alba';

jest.mock('../src/submissions/api', () => ({
  listSubmissions: jest.fn(),
  getSubmission: jest.fn(),
  reviewSubmission: jest.fn(),
}));
const list = listSubmissions as jest.MockedFunction<typeof listSubmissions>;
const get = getSubmission as jest.MockedFunction<typeof getSubmission>;
const review = reviewSubmission as jest.MockedFunction<typeof reviewSubmission>;
const t = copy.submissions;

const row = (over: Partial<SubmissionRow> = {}): SubmissionRow => ({
  id: 's-1',
  status: 'SUBMITTED',
  studentName: 'Laura Gómez',
  cohortId: 'c-1',
  cohortCode: 'BACH-1',
  lessonTitle: 'Actividad práctica 2',
  moduleName: 'Matemáticas',
  hasFile: true,
  submittedAt: new Date().toISOString(),
  reviewedAt: null,
  reviewerName: null,
  ...over,
});

const detail = (over: Partial<SubmissionDetail> = {}): SubmissionDetail => ({
  ...row(),
  text: null,
  answers: [
    { prompt: '¿Qué es una función?', answer: 'Una relación' },
    { prompt: '¿Y su dominio?', answer: '' },
  ],
  file: { name: 'hoja.pdf', url: 'https://s/hoja.pdf' },
  feedback: null,
  activityInstructions: 'Responde las preguntas.',
  ...over,
});

const wrap = (node: React.ReactNode) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 32, right: 0, bottom: 24, left: 0 },
      }}
    >
      <ThemeProvider theme={theme} mode="light">
        <ToastProvider>{node}</ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );

afterEach(() => jest.clearAllMocks());

describe('SubmissionsInbox', () => {
  it('lists what waits for review and opens it', async () => {
    list.mockResolvedValue([row()]);
    await wrap(<SubmissionsInbox />);
    expect(list).toHaveBeenCalledWith('SUBMITTED');
    await fireEvent.press(await screen.findByText('Laura Gómez'));
    expect(router.push).toHaveBeenCalledWith('/entregas/c-1/s-1');
  });

  it('says so when nothing waits', async () => {
    list.mockResolvedValue([]);
    await wrap(<SubmissionsInbox />);
    expect(await screen.findByText(t.empty.SUBMITTED)).toBeTruthy();
  });
});

describe('Review', () => {
  beforeEach(() =>
    (useLocalSearchParams as jest.Mock).mockReturnValue({ cohortId: 'c-1', id: 's-1' })
  );

  it('shows the answers question by question, and the file', async () => {
    get.mockResolvedValue(detail());
    await wrap(<Review />);
    expect(await screen.findByText('1. ¿Qué es una función?')).toBeTruthy();
    expect(screen.getByText('Una relación')).toBeTruthy();
    expect(screen.getByText(t.noAnswer)).toBeTruthy();
    expect(screen.getByRole('button', { name: t.openFile('hoja.pdf') })).toBeTruthy();
    expect(get).toHaveBeenCalledWith('c-1', 's-1');
  });

  it('approves in one press and goes on to the next one waiting', async () => {
    get.mockResolvedValue(detail());
    review.mockResolvedValue({});
    list.mockResolvedValue([row(), row({ id: 's-2', cohortId: 'c-2' })]);
    await wrap(<Review />);
    await fireEvent.press(await screen.findByRole('button', { name: t.approve }));
    expect(review).toHaveBeenCalledWith('c-1', 's-1', 'APPROVED', undefined);
    expect(router.replace).toHaveBeenCalledWith('/entregas/c-2/s-2');
  });

  it('goes back to the list when nothing else waits', async () => {
    get.mockResolvedValue(detail());
    review.mockResolvedValue({});
    list.mockResolvedValue([row()]);
    await wrap(<Review />);
    await fireEvent.press(await screen.findByRole('button', { name: t.approve }));
    expect(router.back).toHaveBeenCalled();
  });

  it('returns only with a comment', async () => {
    get.mockResolvedValue(detail());
    review.mockResolvedValue({});
    list.mockResolvedValue([]);
    await wrap(<Review />);
    await fireEvent.press(await screen.findByRole('button', { name: t.return }));
    const send = await screen.findByRole('button', { name: t.confirmReturn });
    expect(send.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(t.feedbackLabel), '  Falta la pregunta 2  ');
    await fireEvent.press(screen.getByRole('button', { name: t.confirmReturn }));
    expect(review).toHaveBeenCalledWith('c-1', 's-1', 'RETURNED', 'Falta la pregunta 2');
  });

  it('shows who already decided it, without buttons', async () => {
    get.mockResolvedValue(
      detail({
        status: 'APPROVED',
        reviewerName: 'Marta Gil',
        reviewedAt: new Date().toISOString(),
      })
    );
    await wrap(<Review />);
    expect(await screen.findByText(t.approvedBy('Marta Gil', 'ahora'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.approve })).toBeNull();
  });

  it('says it when someone else decided first, and shows it as it is now', async () => {
    get.mockResolvedValueOnce(detail()).mockResolvedValue(
      detail({
        status: 'APPROVED',
        reviewerName: 'Marta Gil',
        reviewedAt: new Date().toISOString(),
      })
    );
    review.mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'Solo se revisa una actividad que está en revisión')
    );
    await wrap(<Review />);
    await fireEvent.press(await screen.findByRole('button', { name: t.approve }));
    expect(
      await screen.findByText('Solo se revisa una actividad que está en revisión')
    ).toBeTruthy();
    expect(await screen.findByText(t.approvedBy('Marta Gil', 'ahora'))).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
