import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import { ThemeProvider, ToastProvider } from '@fluxus-ui/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '../src/api';
import { copy } from '../src/copy';
import {
  getAttempt,
  getExam,
  requestAnotherChance,
  saveAnswers,
  startAttempt,
  submitAttempt,
  type AttemptView,
  type ExamView,
} from '../src/learn/examApi';
import { Attempt } from '../src/learn/Attempt';
import { Exam } from '../src/learn/Exam';
import { follow } from '../src/links';
import { theme } from '../theme/alba';

jest.mock('../src/learn/examApi', () => ({
  ...jest.requireActual('../src/learn/examApi'),
  getExam: jest.fn(),
  startAttempt: jest.fn(),
  getAttempt: jest.fn(),
  saveAnswers: jest.fn(),
  submitAttempt: jest.fn(),
  requestAnotherChance: jest.fn(),
}));
jest.mock('../src/SessionProvider', () => ({
  useSession: () => ({
    state: { kind: 'in', me: { person: { givenName: 'Laura', familyName: 'Gómez' } } },
  }),
}));

const t = copy.learn.exam;

const exam = (over: Partial<ExamView> = {}): ExamView => ({
  gate: null,
  assessment: {
    assignmentId: 'x-1',
    title: 'Examen final de Ciencias',
    moduleName: 'Ciencias',
    kind: 'FINAL',
    subjectName: null,
    instructions: null,
    instructionsHtml: null,
    questionCount: 2,
    totalPoints: 10,
    timeLimitMinutes: 30,
    timerExempt: false,
    attemptsAllowed: 3,
    attemptsUsed: 1,
    dueAt: null,
    passPercent: 60,
    reviewPolicy: 'FULL_AFTER_GRADED',
    preview: false,
  },
  active: null,
  attempts: [
    {
      id: 't-0',
      number: 1,
      status: 'GRADED',
      startedAt: '2026-12-17T10:00:00.000Z',
      submittedAt: '2026-12-17T10:20:00.000Z',
      score: { value: 4, max: 10, percent: 40, passed: false },
    },
  ],
  cannotStart: null,
  blocked: false,
  attemptRequest: null,
  navigation: { previous: null, next: null },
  phone: '573001112233',
  ...over,
});

const question = (code: string, over: Partial<AttemptView['questions'][number]> = {}) => ({
  code,
  type: 'single_choice' as const,
  text: `Pregunta ${code}`,
  textHtml: `Pregunta <strong>${code}</strong>`,
  options: [
    { code: 'a', text: 'Opción A', textHtml: 'Opción A' },
    { code: 'b', text: 'Opción B', textHtml: 'Opción B' },
  ],
  points: 5,
  answer: null,
  correct: null,
  pointsAwarded: null,
  feedback: null,
  feedbackHtml: null,
  ...over,
});

const attempt = (over: Partial<AttemptView> = {}): AttemptView => ({
  id: 't-1',
  assignmentId: 'x-1',
  number: 2,
  status: 'IN_PROGRESS',
  title: 'Examen final de Ciencias',
  instructionsHtml: null,
  closingText: null,
  timed: false,
  deadlineAt: null,
  serverNow: new Date().toISOString(),
  submittedAt: null,
  review: 'FULL',
  score: null,
  questions: [question('q1'), question('q2', { type: 'true_false', options: [] })],
  outcome: null,
  attemptsLeft: 1,
  preview: false,
  activeAttemptId: null,
  next: null,
  ...over,
});

async function show(node: React.ReactElement) {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
      }}
    >
      <ThemeProvider theme={theme} mode="light">
        <ToastProvider>{node}</ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

beforeEach(() => {
  (saveAnswers as jest.Mock).mockResolvedValue({ savedAt: 'x', deadlineAt: null, answered: 1 });
});
afterEach(() => jest.clearAllMocks());

describe('Exam', () => {
  it('dice qué esperar y empieza un intento', async () => {
    (getExam as jest.Mock).mockResolvedValue(exam());
    (startAttempt as jest.Mock).mockResolvedValue({ attemptId: 't-1', deadlineAt: null });
    await show(<Exam id="x-1" />);
    expect(await screen.findByText('Examen final de Ciencias')).toBeTruthy();
    expect(screen.getByText(t.questionsValue(2, 10))).toBeTruthy();
    expect(screen.getByText(t.timeValue(30))).toBeTruthy();
    expect(screen.getByText(t.attemptsValue(2, 3))).toBeTruthy();
    expect(screen.getByText(t.passValue(60))).toBeTruthy();
    expect(screen.getByText(t.noPause)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t.start }));
    expect(startAttempt).toHaveBeenCalledWith('x-1');
    expect(router.push).toHaveBeenCalledWith('/examen/intento/t-1');
  });

  it('con un intento abierto, lo continúa', async () => {
    (getExam as jest.Mock).mockResolvedValue(
      exam({ active: { id: 't-9', deadlineAt: null }, cannotStart: 'IN_PROGRESS' })
    );
    await show(<Exam id="x-1" />);
    await fireEvent.press(await screen.findByRole('button', { name: t.continue }));
    expect(router.push).toHaveBeenCalledWith('/examen/intento/t-9');
    expect(screen.queryByRole('button', { name: t.start })).toBeNull();
  });

  it('abre un intento del historial', async () => {
    (getExam as jest.Mock).mockResolvedValue(exam());
    await show(<Exam id="x-1" />);
    await fireEvent.press(await screen.findByText(t.attemptNumber(1)));
    expect(router.push).toHaveBeenCalledWith('/examen/intento/t-0');
  });

  it('sin intentos y sin aprobar: pide otra oportunidad y abre WhatsApp', async () => {
    (getExam as jest.Mock).mockResolvedValue(
      exam({ cannotStart: 'NO_ATTEMPTS_LEFT', blocked: true })
    );
    (requestAnotherChance as jest.Mock).mockResolvedValue({
      requestId: 'r-1',
      requestedAt: '2026-12-18T10:00:00.000Z',
    });
    const open$ = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await show(<Exam id="x-1" />);
    expect(await screen.findByText(t.anotherChance.body)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.start })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: t.anotherChance.ask }));
    expect(requestAnotherChance).toHaveBeenCalledWith('x-1');
    await fireEvent.press(await screen.findByRole('button', { name: t.anotherChance.whatsapp }));
    expect(open$).toHaveBeenCalledWith(
      `https://wa.me/573001112233?text=${encodeURIComponent(
        t.anotherChance.message('Laura', 'Examen final de Ciencias', 'r-1')
      )}`
    );
  });

  it('si el servidor no deja empezar, dice por qué', async () => {
    (getExam as jest.Mock).mockResolvedValue(exam());
    (startAttempt as jest.Mock).mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'La fecha límite ya pasó')
    );
    await show(<Exam id="x-1" />);
    await fireEvent.press(await screen.findByRole('button', { name: t.start }));
    expect(await screen.findByText('La fecha límite ya pasó')).toBeTruthy();
  });
});

describe('Attempt', () => {
  it('una pregunta por vista: lo elegido se guarda solo y entregar avisa lo que falta', async () => {
    (getAttempt as jest.Mock).mockResolvedValueOnce(attempt()).mockResolvedValue(
      attempt({
        status: 'GRADED',
        outcome: 'PASSED',
        score: { value: 10, max: 10, percent: 100, passed: true },
        next: { href: '/aprender/tema/a-9', title: 'Química' },
      })
    );
    (submitAttempt as jest.Mock).mockResolvedValue({});
    await show(<Attempt id="t-1" />);
    expect(await screen.findByText(`${t.questionOf(1, 2)} · ${t.points(5)}`)).toBeTruthy();
    // El HTML de la pregunta, en texto.
    expect(screen.getByText('Pregunta q1')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Opción B' }));
    await waitFor(() => expect(saveAnswers).toHaveBeenCalledWith('t-1', { q1: 'b' }));
    expect(screen.getByText(t.progress(1, 2))).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: t.next }));
    expect(await screen.findByRole('radio', { name: t.true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t.reviewAndSubmit }));
    expect(await screen.findByText(t.confirmUnanswered(1, '2'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t.confirmSubmit }));
    await waitFor(() => expect(submitAttempt).toHaveBeenCalledWith('t-1'));
    expect(await screen.findByText(t.result.passedTitle)).toBeTruthy();
    expect(screen.getByText(t.score(10, 10, 100))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t.closing.nextTitle('Química') }));
    expect(router.push).toHaveBeenCalledWith('/aprender/tema/a-9');
  });

  it('saltar a una pregunta desde el índice', async () => {
    (getAttempt as jest.Mock).mockResolvedValue(attempt());
    await show(<Attempt id="t-1" />);
    await fireEvent.press(await screen.findByRole('button', { name: t.indexItem(2, false) }));
    expect(await screen.findByText(`${t.questionOf(2, 2)} · ${t.points(5)}`)).toBeTruthy();
  });

  it('si el servidor lo cerró por tiempo, se recarga con el resultado', async () => {
    (getAttempt as jest.Mock)
      .mockResolvedValueOnce(attempt())
      .mockResolvedValue(attempt({ status: 'EXPIRED', outcome: 'RETRY', score: null }));
    (saveAnswers as jest.Mock).mockRejectedValue(new ApiError(410, 'ATTEMPT_EXPIRED', 'x'));
    await show(<Attempt id="t-1" />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Opción A' }));
    expect(await screen.findByText(t.result.expired)).toBeTruthy();
    expect(screen.getByText(t.result.expiredBody)).toBeTruthy();
  });

  it('con tiempo, el reloj a la vista', async () => {
    (getAttempt as jest.Mock).mockResolvedValue(
      attempt({
        timed: true,
        deadlineAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      })
    );
    await show(<Attempt id="t-1" />);
    expect(await screen.findByLabelText(/^Quedan (9|10) minutos/)).toBeTruthy();
  });

  it('no aprobó: dice cuántos le quedan e intenta de nuevo', async () => {
    (getAttempt as jest.Mock).mockResolvedValue(
      attempt({
        status: 'GRADED',
        outcome: 'RETRY',
        attemptsLeft: 1,
        score: { value: 4, max: 10, percent: 40, passed: false },
        questions: [
          question('q1', { answer: 'a', correct: false, pointsAwarded: 0, feedback: 'Repasa' }),
        ],
      })
    );
    (startAttempt as jest.Mock).mockResolvedValue({ attemptId: 't-2', deadlineAt: null });
    await show(<Attempt id="t-1" />);
    expect(await screen.findByText(t.result.retryTitle)).toBeTruthy();
    expect(screen.getByText(t.closing.lastAttempt)).toBeTruthy();
    expect(screen.getByText(`${t.answerLabel}: Opción A`)).toBeTruthy();
    expect(screen.getByText(t.incorrect)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t.closing.retry }));
    expect(router.replace).toHaveBeenCalledWith('/examen/intento/t-2');
  });

  it('la nota oculta no se muestra', async () => {
    (getAttempt as jest.Mock).mockResolvedValue(
      attempt({ status: 'SUBMITTED', outcome: 'PENDING', review: 'NONE', score: null })
    );
    await show(<Attempt id="t-1" />);
    expect(await screen.findByText(t.result.hidden)).toBeTruthy();
    expect(screen.getByText(t.closing.pendingBody)).toBeTruthy();
  });
});

describe('links', () => {
  it('un examen o un intento de la web se abren en la app', async () => {
    await act(async () => {
      follow('/aprender/examen/x-1');
      follow('/aprender/examen/x-1/intento/t-3');
    });
    expect(router.push).toHaveBeenCalledWith('/examen/x-1');
    expect(router.push).toHaveBeenCalledWith('/examen/intento/t-3');
  });
});
