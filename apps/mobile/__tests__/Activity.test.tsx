import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@fluxus-ui/native';
import { ApiError } from '../src/api';
import { copy } from '../src/copy';
import { Activity, plainText, type ActivitySpec } from '../src/learn/Activity';
import { check, prepare, send, upload, type SubmissionView } from '../src/learn/submit';
import { choosePdf, choosePhotos } from '../src/learn/pick';
import { theme } from '../theme/alba';

jest.mock('../src/learn/submit', () => ({
  ...jest.requireActual('../src/learn/submit'),
  check: jest.fn(),
  prepare: jest.fn(),
  upload: jest.fn(),
  send: jest.fn(),
}));
jest.mock('../src/learn/pick', () => ({
  takePhoto: jest.fn(),
  choosePhotos: jest.fn(),
  choosePdf: jest.fn(),
}));

const t = copy.learn.activity;
const spec = (over: Partial<ActivitySpec> = {}): ActivitySpec => ({
  html: '<p>Responde las <b>dos</b> preguntas.</p>',
  accepts: 'TEXT_OR_FILE',
  prompts: ['¿Cuánto es 2 + 2?', '¿Y 3 + 3?'],
  autoApprove: true,
  ...over,
});
const sent = (over: Partial<SubmissionView> = {}): SubmissionView => ({
  id: 's-1',
  status: 'APPROVED',
  text: null,
  answers: [],
  file: null,
  feedback: null,
  submittedAt: '2026-11-29T12:00:00.000Z',
  reviewedAt: '2026-11-29T12:00:00.000Z',
  ...over,
});
const onSent = jest.fn();
// La retícula de adjuntos se dibuja cuando sabe su ancho.
const measure = () =>
  fireEvent(screen.getByTestId('attachments-row'), 'layout', {
    nativeEvent: { layout: { width: 316, height: 100, x: 0, y: 0 } },
  });

const show = (activity = spec(), submission: SubmissionView | null = null) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 32, right: 0, bottom: 24, left: 0 },
      }}
    >
      <ThemeProvider theme={theme} mode="light">
        <Activity assignmentId="a-1" activity={activity} submission={submission} onSent={onSent} />
      </ThemeProvider>
    </SafeAreaProvider>
  );

beforeEach(() => {
  (check as jest.Mock).mockResolvedValue({ valid: true });
  (send as jest.Mock).mockResolvedValue(sent());
  (prepare as jest.Mock).mockResolvedValue({
    kind: 'bytes',
    bytes: new Uint8Array(5),
    mimeType: 'application/pdf',
  });
  (upload as jest.Mock).mockResolvedValue('m-1');
});
afterEach(() => jest.clearAllMocks());

describe('Activity', () => {
  it('says what is missing, and sends the answers once they are all written', async () => {
    await show();
    expect(screen.getByText(t.answered(0, 2))).toBeTruthy();
    const button = screen.getByRole('button', { name: t.missing.answers(2) });
    expect(button.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(t.answerLabel(1, '¿Cuánto es 2 + 2?')), '4');
    await fireEvent.changeText(screen.getByLabelText(t.answerLabel(2, '¿Y 3 + 3?')), ' 6 ');
    expect(screen.getByText(t.answered(2, 2))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t.send }));
    expect(check).toHaveBeenCalledWith('a-1', { answers: ['4', '6'] }, false);
    expect(send).toHaveBeenCalledWith('a-1', { answers: ['4', '6'] }, null);
    expect(upload).not.toHaveBeenCalled();
    expect(onSent).toHaveBeenCalledWith(sent());
  });

  it('with the sheet, checks before uploading anything (29/11)', async () => {
    (choosePhotos as jest.Mock).mockResolvedValue([
      { kind: 'photo', uri: 'file:///1.jpg', width: 10, height: 10 },
      { kind: 'photo', uri: 'file:///2.jpg', width: 10, height: 10 },
    ]);
    await show();
    await fireEvent.press(screen.getByRole('radio', { name: t.modes.upload }));
    await measure();
    await fireEvent.press(screen.getByRole('button', { name: t.slots.add }));
    await fireEvent.press(await screen.findByRole('button', { name: t.choosePhotos }));
    expect(await screen.findByText(t.slots.count(2, 10))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t.send }));
    expect(check).toHaveBeenCalledWith('a-1', {}, true);
    const order = [check, prepare, upload, send].map(
      (fn) => (fn as jest.Mock).mock.invocationCallOrder[0]
    );
    expect(order).toEqual([...order].sort((a, b) => (a ?? 0) - (b ?? 0)));
    expect(send).toHaveBeenCalledWith('a-1', {}, 'm-1');
  });

  it('uploads nothing when the server would not take it, and says why', async () => {
    (check as jest.Mock).mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'Esta actividad ya fue aprobada')
    );
    (choosePdf as jest.Mock).mockResolvedValue({
      kind: 'pdf',
      uri: 'file:///h.pdf',
      name: 'h.pdf',
      size: 1000,
    });
    await show(spec({ accepts: 'FILE', prompts: [] }));
    await measure();
    await fireEvent.press(screen.getByRole('button', { name: t.slots.add }));
    await fireEvent.press(await screen.findByRole('button', { name: t.choosePdf }));
    await fireEvent.press(await screen.findByRole('button', { name: t.send }));
    expect(await screen.findByText('Esta actividad ya fue aprobada')).toBeTruthy();
    expect(prepare).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it('does not take a PDF over 50 MB', async () => {
    (choosePdf as jest.Mock).mockResolvedValue({
      kind: 'pdf',
      uri: 'file:///h.pdf',
      name: 'h.pdf',
      size: 60 * 1024 * 1024,
    });
    await show(spec({ accepts: 'FILE', prompts: [] }));
    await measure();
    await fireEvent.press(screen.getByRole('button', { name: t.slots.add }));
    await fireEvent.press(await screen.findByRole('button', { name: t.choosePdf }));
    expect(await screen.findByText(t.tooBig(60))).toBeTruthy();
    expect(screen.getByRole('button', { name: t.missing.file })).toBeTruthy();
  });

  it('opens a returned one with the comment and what was written', async () => {
    await show(
      spec(),
      sent({
        status: 'RETURNED',
        feedback: 'Revisa la segunda.',
        answers: [
          { prompt: '¿Cuánto es 2 + 2?', answer: '4' },
          { prompt: '¿Y 3 + 3?', answer: '5' },
        ],
      })
    );
    expect(screen.getByText(/Revisa la segunda\./)).toBeTruthy();
    expect(screen.getByLabelText(t.answerLabel(2, '¿Y 3 + 3?')).props.value).toBe('5');
    expect(screen.getByRole('button', { name: t.resend })).toBeTruthy();
  });

  it('shows one in review, and lets it be corrected before anyone reviews it', async () => {
    await show(spec(), sent({ status: 'SUBMITTED', reviewedAt: null }));
    expect(screen.getByText(t.submitted.title)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.resend })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: t.submitted.replace }));
    expect(screen.getByRole('button', { name: t.missing.answers(2) })).toBeTruthy();
  });

  it('reads the instructions as text', () => {
    expect(plainText('<p>Uno &amp; dos</p><ul><li>a</li><li>b</li></ul>')).toBe(
      'Uno & dos\n• a\n• b'
    );
  });
});
