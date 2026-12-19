import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { DeviceEventEmitter, Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ThemeProvider, ToastProvider } from '@fluxus-ui/native';
import { ApiError } from '../src/api';
import { copy } from '../src/copy';
import {
  closeConversation,
  createTemplate,
  deleteTemplate,
  getConversation,
  getQuickReplies,
  pulse,
  createPersonFromChat,
  enrollFromChat,
  getChatFile,
  linkByEmail,
  previewEnrollment,
  replyToConversation,
  requestService,
  sendFollowUp,
  sendPaymentLink,
  sendServiceLink,
  sendVoiceNote,
  type ChatFile,
  takeConversation,
  type Conversation,
} from '../src/messages/api';
import * as audio from 'expo-audio';
import { Thread } from '../src/messages/Thread';
import * as push from '../src/push/push';
import { theme } from '../theme/alba';

jest.mock('../src/messages/api', () => ({
  ...jest.requireActual('../src/messages/api'),
  getConversation: jest.fn(),
  takeConversation: jest.fn(),
  replyToConversation: jest.fn(),
  sendVoiceNote: jest.fn(),
  sendPaymentLink: jest.fn(),
  getChatFile: jest.fn(),
  sendFollowUp: jest.fn(),
  createPersonFromChat: jest.fn(),
  linkByEmail: jest.fn(),
  requestService: jest.fn(),
  sendServiceLink: jest.fn(),
  previewEnrollment: jest.fn(),
  enrollFromChat: jest.fn(),
  closeConversation: jest.fn(),
  createTemplate: jest.fn(),
  updateTemplate: jest.fn(),
  deleteTemplate: jest.fn(),
  pulse: jest.fn(),
  mediaUrl: jest.fn(async () => 'https://storage.test/a.ogg'),
  getQuickReplies: jest.fn(async () => ({
    team: [{ id: 'r1', shortcut: 'horario', title: 'Horario', body: 'Atendemos de 8 a 6.' }],
    suggested: [{ id: 'requisitos', text: 'Necesitas tu documento.' }],
  })),
}));
jest.mock('../src/SessionProvider', () => ({
  useSession: () => ({
    state: {
      kind: 'in',
      me: {
        person: { id: 'staff-1', givenName: 'Marta', familyName: 'Gil' },
        roles: ['OPERATIONS'],
      },
    },
  }),
}));
const get = getConversation as jest.MockedFunction<typeof getConversation>;

const chat = (over: Partial<Conversation> = {}): Conversation => ({
  id: 'c-1',
  contact: '573001112233',
  contactName: 'Laura',
  personName: null,
  status: 'WAITING',
  assignedToName: null,
  assignedToId: null,
  canReply: true,
  charge: null,
  quick: null,
  lastMessageAt: new Date().toISOString(),
  lastMessage: null,
  messages: [
    {
      id: 'm-1',
      inbound: true,
      body: 'Hola',
      authorName: null,
      fromBot: false,
      media: null,
      replyTo: null,
      at: new Date().toISOString(),
    },
    {
      id: 'm-2',
      inbound: true,
      body: '[audio]',
      authorName: null,
      fromBot: false,
      media: { type: 'audio', name: null, url: '/api/conversations/c-1/messages/m-2/media' },
      replyTo: null,
      at: new Date().toISOString(),
    },
  ],
  ...over,
});

const STATUS_BAR = 32;

async function open() {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: STATUS_BAR, right: 0, bottom: 24, left: 0 },
      }}
    >
      <ThemeProvider theme={theme} mode="light">
        <ToastProvider>
          <Thread id="c-1" />
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

beforeEach(() => (pulse as jest.Mock).mockResolvedValue('s'));
afterEach(() => jest.clearAllMocks());

describe('Thread', () => {
  it('shows the messages, and the file instead of its placeholder', async () => {
    get.mockResolvedValue(chat());
    await open();
    expect(await screen.findByText('Hola')).toBeTruthy();
    expect(screen.queryByText('[audio]')).toBeNull();
    expect(await screen.findByRole('button', { name: copy.audio.play })).toBeTruthy();
  });

  it('takes a chat that waits', async () => {
    get
      .mockResolvedValueOnce(chat())
      .mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: copy.take }));
    expect(takeConversation).toHaveBeenCalledWith('c-1');
    expect(await screen.findByLabelText(copy.reply)).toBeTruthy();
  });

  it('says who has it when another took it first', async () => {
    get.mockResolvedValue(chat());
    (takeConversation as jest.Mock).mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'Lo atiende Pedro Ruiz')
    );
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: copy.take }));
    expect(await screen.findByText('Lo atiende Pedro Ruiz')).toBeTruthy();
  });

  it('answers in a chat of its own; with the field empty the mic takes the place of send', async () => {
    get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
    await open();
    expect(await screen.findByRole('button', { name: copy.chat.voice.record })).toBeTruthy();
    expect(screen.queryByRole('button', { name: copy.send })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText(copy.reply), '  Cuesta 120.000  ');
    await fireEvent.press(screen.getByRole('button', { name: copy.send }));
    expect(replyToConversation).toHaveBeenCalledWith('c-1', 'Cuesta 120.000', null, []);
  });

  it('shows what it sends at once, and clears the field', async () => {
    get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
    let done: () => void = () => undefined;
    (replyToConversation as jest.Mock).mockReturnValue(new Promise<void>((r) => (done = r)));
    await open();
    await fireEvent.changeText(await screen.findByLabelText(copy.reply), 'Ya te escribo');
    await fireEvent.press(screen.getByRole('button', { name: copy.send }));
    expect(screen.getByText('Ya te escribo')).toBeTruthy();
    expect(screen.getByText(copy.chat.sending)).toBeTruthy();
    expect(screen.getByLabelText(copy.reply).props.value).toBe('');
    await act(async () => done());
    expect(screen.queryByText(copy.chat.sending)).toBeNull();
  });

  it('keeps a message that did not go out, and sends it again', async () => {
    get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
    (replyToConversation as jest.Mock).mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'x'));
    await open();
    await fireEvent.changeText(await screen.findByLabelText(copy.reply), 'Hola de nuevo');
    await fireEvent.press(screen.getByRole('button', { name: copy.send }));
    expect(await screen.findByText(copy.chat.failed)).toBeTruthy();
    (replyToConversation as jest.Mock).mockResolvedValue(undefined);
    await fireEvent.press(screen.getByRole('button', { name: copy.retry }));
    expect(replyToConversation).toHaveBeenLastCalledWith('c-1', 'Hola de nuevo', null, []);
    expect(screen.queryByText(copy.chat.failed)).toBeNull();
  });

  it('closes a chat of its own from «+», after asking', async () => {
    get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: copy.chat.more }));
    await fireEvent.press(await screen.findByRole('button', { name: copy.close }));
    expect(closeConversation).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByRole('button', { name: copy.chat.confirmClose }));
    expect(closeConversation).toHaveBeenCalledWith('c-1');
  });

  it('sends to the web after 24 h without an answer', async () => {
    get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1', canReply: false }));
    await open();
    expect(await screen.findByText(copy.noReply)).toBeTruthy();
    expect(screen.queryByLabelText(copy.reply)).toBeNull();
  });

  it('only reads a chat someone else attends', async () => {
    get.mockResolvedValue(
      chat({ status: 'OPEN', assignedToId: 'staff-2', assignedToName: 'Pedro Ruiz' })
    );
    await open();
    expect(await screen.findByText(copy.attendedBy('Pedro Ruiz'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: copy.take })).toBeNull();
    expect(screen.queryByLabelText(copy.reply)).toBeNull();
  });

  it('lifts the bar above the whole keyboard, counting the status bar above the screen', async () => {
    get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
    await open();
    await screen.findByLabelText(copy.reply);
    const area = screen.getByTestId('chat-keyboard');
    // Debajo de la cabecera de 56: su `y` es relativa a la pantalla, no a la ventana.
    await act(async () =>
      fireEvent(area, 'layout', {
        persist: () => undefined,
        nativeEvent: { layout: { x: 0, y: 56, width: 390, height: 732 } },
      })
    );
    await act(async () =>
      // En iOS escucha `keyboardWillShow`; en Android, `keyboardDidShow`.
      DeviceEventEmitter.emit(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', {
        endCoordinates: { screenX: 0, screenY: 520, width: 390, height: 324 },
        duration: 0,
        easing: 'keyboard',
      })
    );
    // Lo que tapa el teclado: 32 + 56 + 732 − 520 = 300.
    const bottom = StyleSheet.flatten(
      screen.getByTestId('chat-keyboard').props.style
    ).paddingBottom;
    expect(bottom).toBe(STATUS_BAR + 56 + 732 - 520);
  });

  it('silences its own notice while it is on screen (29/11)', async () => {
    const watched = jest.spyOn(push, 'setOpenChat');
    await open();
    expect(watched).toHaveBeenLastCalledWith('c-1');
    await act(async () => screen.unmount());
    expect(watched).toHaveBeenLastCalledWith(null);
  });

  it('goes back', async () => {
    get.mockResolvedValue(chat());
    await open();
    await fireEvent.press(await screen.findByRole('button', { name: copy.back }));
    expect(router.back).toHaveBeenCalled();
  });

  // 15/12: «/» al empezar abre las respuestas rápidas y lo que sigue las filtra.
  it('«/hor» ofrece la del equipo y la pone en la caja', async () => {
    get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
    await open();
    const box = await screen.findByLabelText(copy.reply);
    await fireEvent.changeText(box, '/');
    expect(await screen.findByRole('button', { name: '/horario, Horario' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '/requisitos, Requisitos' })).toBeTruthy();
    await fireEvent.changeText(box, '/hor');
    expect(screen.queryByRole('button', { name: '/requisitos, Requisitos' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: '/horario, Horario' }));
    expect(screen.getByLabelText(copy.reply).props.value).toBe('Atendemos de 8 a 6.');
    expect(screen.queryByRole('button', { name: '/horario, Horario' })).toBeNull();
  });

  describe('nota de voz (18/12)', () => {
    const recorder = (audio as unknown as { recorder: { isRecording: boolean; uri: string } })
      .recorder;
    // El borrador de otras pruebas sigue en memoria: con la caja vacía aparece el micrófono.
    async function record() {
      await fireEvent.changeText(await screen.findByLabelText(copy.reply), '');
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.voice.record }));
    }
    beforeEach(() => {
      recorder.isRecording = false;
      get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
    });

    it('graba al tocar el micrófono y la envía; se ve al instante', async () => {
      let done: () => void = () => undefined;
      (sendVoiceNote as jest.Mock).mockReturnValue(new Promise<void>((r) => (done = r)));
      await open();
      await record();
      expect(audio.requestRecordingPermissionsAsync).toHaveBeenCalled();
      expect(audio.setAudioModeAsync).toHaveBeenCalledWith({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      expect(recorder.isRecording).toBe(true);
      expect(screen.queryByLabelText(copy.reply)).toBeNull();

      await fireEvent.press(screen.getByRole('button', { name: copy.chat.voice.send }));
      expect(sendVoiceNote).toHaveBeenCalledWith('c-1', 'file:///cache/nota.m4a', null);
      expect(recorder.isRecording).toBe(false);
      expect(screen.getByText(copy.chat.voice.note)).toBeTruthy();
      expect(screen.getByText(copy.chat.sending)).toBeTruthy();
      expect(await screen.findByLabelText(copy.reply)).toBeTruthy();
      await act(async () => done());
      expect(screen.queryByText(copy.chat.sending)).toBeNull();
    });

    it('descartar vuelve a la caja sin enviar', async () => {
      await open();
      await record();
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.voice.discard }));
      expect(await screen.findByLabelText(copy.reply)).toBeTruthy();
      expect(sendVoiceNote).not.toHaveBeenCalled();
      expect(recorder.isRecording).toBe(false);
    });

    it('si no salió, se reintenta con el mismo archivo', async () => {
      (sendVoiceNote as jest.Mock).mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'x'));
      await open();
      await record();
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.voice.send }));
      expect(await screen.findByText(copy.chat.failed)).toBeTruthy();
      (sendVoiceNote as jest.Mock).mockResolvedValue(undefined);
      await fireEvent.press(screen.getByRole('button', { name: copy.retry }));
      expect(sendVoiceNote).toHaveBeenLastCalledWith('c-1', 'file:///cache/nota.m4a', null);
      expect(replyToConversation).not.toHaveBeenCalled();
    });

    it('sin permiso del micrófono lo dice y no deja enviar', async () => {
      (audio.requestRecordingPermissionsAsync as jest.Mock).mockResolvedValueOnce({
        granted: false,
      });
      await open();
      await record();
      expect(await screen.findByText(copy.chat.voice.denied)).toBeTruthy();
      const sendButton = screen.getByRole('button', { name: copy.chat.voice.send });
      expect(sendButton.props.accessibilityState.disabled).toBe(true);
      expect(recorder.isRecording).toBe(false);
    });
  });

  describe('citar (18/12)', () => {
    beforeEach(() => get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' })));

    it('mantener pulsado un mensaje lo cita y la respuesta sale con su id', async () => {
      await open();
      await fireEvent(await screen.findByText('Hola'), 'longPress');
      expect(screen.getByText(copy.chat.quote.replyingTo('Laura'))).toBeTruthy();
      await fireEvent.changeText(screen.getByLabelText(copy.reply), 'Claro');
      await fireEvent.press(screen.getByRole('button', { name: copy.send }));
      expect(replyToConversation).toHaveBeenLastCalledWith('c-1', 'Claro', 'm-1', []);
      expect(screen.queryByText(copy.chat.quote.replyingTo('Laura'))).toBeNull();
    });

    it('la «×» quita la cita', async () => {
      await open();
      await fireEvent(await screen.findByText('Hola'), 'longPress');
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.quote.cancel }));
      expect(screen.queryByText(copy.chat.quote.replyingTo('Laura'))).toBeNull();
      await fireEvent.changeText(screen.getByLabelText(copy.reply), 'Sin cita');
      await fireEvent.press(screen.getByRole('button', { name: copy.send }));
      expect(replyToConversation).toHaveBeenLastCalledWith('c-1', 'Sin cita', null, []);
    });

    it('en un chat ajeno no se cita', async () => {
      get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-2' }));
      await open();
      await fireEvent(await screen.findByText('Hola'), 'longPress');
      expect(screen.queryByText(copy.chat.quote.replyingTo('Laura'))).toBeNull();
    });

    it('lo citado se ve encima del mensaje que lo cita', async () => {
      const base = chat({ status: 'OPEN', assignedToId: 'staff-1' });
      get.mockResolvedValue({
        ...base,
        messages: [
          ...base.messages,
          {
            id: 'm-3',
            inbound: false,
            body: 'Te respondo',
            authorName: 'Marta Gil',
            fromBot: false,
            media: null,
            replyTo: { body: '¿Cuánto cuesta?', inbound: true },
            at: new Date().toISOString(),
          },
        ],
      });
      await open();
      expect(await screen.findByText('¿Cuánto cuesta?')).toBeTruthy();
    });
  });

  describe('cobrar desde «+» (18/12)', () => {
    const withCharge = () =>
      chat({
        status: 'OPEN',
        assignedToId: 'staff-1',
        charge: { position: 2, amount: 95000, dueOn: '2026-12-20', hasEmail: false },
      });

    it('deja el link de la próxima cuota en el chat', async () => {
      get.mockResolvedValue(withCharge());
      (sendPaymentLink as jest.Mock).mockResolvedValue({ sent: true });
      await open();
      await fireEvent.press(await screen.findByRole('button', { name: copy.chat.more }));
      expect(screen.getByText(copy.chat.charge.title)).toBeTruthy();
      const email = screen.getByRole('button', { name: copy.chat.charge.byEmail });
      expect(email.props.accessibilityState.disabled).toBe(true);
      expect(screen.getByText(copy.chat.charge.noEmail)).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.charge.toChat }));
      expect(sendPaymentLink).toHaveBeenCalledWith('c-1', 'chat', undefined);
    });

    it('cobro rápido: elige cuántos componentes y suma su precio', async () => {
      get.mockResolvedValue(
        chat({
          status: 'OPEN',
          assignedToId: 'staff-1',
          quick: {
            stages: [
              { name: 'Fundamentos', amount: 95000 },
              { name: 'Ciencias', amount: 95000 },
            ],
            hasEmail: true,
          },
        })
      );
      await open();
      await fireEvent.press(await screen.findByRole('button', { name: copy.chat.more }));
      expect(screen.getByText(copy.chat.charge.quickTitle)).toBeTruthy();
      expect(screen.getByText(/por «Fundamentos»\.$/)).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.charge.byEmail }));
      expect(sendPaymentLink).toHaveBeenCalledWith('c-1', 'email', 1);
    });

    it('sin cuota ni cobro rápido no aparece', async () => {
      get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
      await open();
      await fireEvent.press(await screen.findByRole('button', { name: copy.chat.more }));
      expect(screen.queryByText(copy.chat.charge.title)).toBeNull();
      expect(screen.queryByText(copy.chat.charge.quickTitle)).toBeNull();
    });
  });

  describe('ficha y demás acciones (19/12)', () => {
    const file = (over: Partial<ChatFile> = {}): ChatFile => ({
      file: null,
      wantsToContinue: null,
      can: { createPerson: true, charge: true, enroll: true },
      ...over,
    });
    const openFile = async () => {
      await open();
      await fireEvent.press(await screen.findByRole('button', { name: copy.chat.file.open }));
    };

    it('la ficha de la persona enlazada: ruta, matrícula y cartera', async () => {
      get.mockResolvedValue(
        chat({
          status: 'OPEN',
          assignedToId: 'staff-1',
          personName: 'Laura Gómez',
          personCode: 'P-7',
        })
      );
      (getChatFile as jest.Mock).mockResolvedValue(
        file({
          file: {
            enrollment: {
              id: 'e-1',
              cohortId: 'c-9',
              cohortCode: 'BACH-2026-2',
              status: 'ACTIVE',
              progress: { programName: 'Bachillerato', percent: 40 },
            },
            more: 1,
            account: { status: 'OVERDUE', pending: 95000, overdue: 95000 },
            route: { lastApprovedGrade: 9, startGrade: 10, components: 6 },
          },
        })
      );
      await openFile();
      expect(await screen.findByText('BACH-2026-2')).toBeTruthy();
      expect(screen.getByText(copy.chat.file.route(9, 10, 6))).toBeTruthy();
      expect(screen.getByText(`Bachillerato · ${copy.chat.file.progress(40)}`)).toBeTruthy();
      expect(screen.getByText(copy.chat.file.accountStatus.OVERDUE)).toBeTruthy();
      expect(screen.getByText(copy.chat.file.more(1))).toBeTruthy();
    });

    it('sin enlazar: enlaza por correo', async () => {
      get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
      (getChatFile as jest.Mock).mockResolvedValue(file());
      (linkByEmail as jest.Mock).mockResolvedValue({});
      await openFile();
      expect(await screen.findByText(copy.chat.file.unlinked)).toBeTruthy();
      await fireEvent.changeText(screen.getByLabelText(copy.chat.file.link.email), 'laura@x.co');
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.file.link.submit }));
      expect(linkByEmail).toHaveBeenCalledWith('c-1', 'laura@x.co');
    });

    it('crea la persona con lo que contó al bot', async () => {
      get.mockResolvedValue({
        ...chat({ status: 'OPEN', assignedToId: 'staff-1' }),
        intake: {
          kind: 'ENROLL',
          complete: true,
          fields: [{ label: 'Nombre', value: 'Laura Gómez' }],
          consentAt: null,
        },
      });
      (getChatFile as jest.Mock).mockResolvedValue(file());
      (createPersonFromChat as jest.Mock).mockResolvedValue({ personCode: 'P-9' });
      await openFile();
      expect(await screen.findByText(copy.chat.intake.ENROLL)).toBeTruthy();
      expect(screen.getByText('Laura Gómez')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.file.createPerson }));
      expect(createPersonFromChat).toHaveBeenCalledWith('c-1');
    });

    it('quiere seguir: comprueba y matricula desde su componente', async () => {
      get.mockResolvedValue(
        chat({
          status: 'OPEN',
          assignedToId: 'staff-1',
          personName: 'Laura Gómez',
          personCode: 'P-7',
        })
      );
      (getChatFile as jest.Mock).mockResolvedValue(
        file({
          wantsToContinue: {
            requestId: 'r-1',
            cohort: { id: 'c-9', code: 'BACH-2026-2', open: true },
            module: { position: 5, isFirst: false },
            handle: 'laura@x.co',
            lastApprovedGrade: 9,
            components: 6,
          },
        })
      );
      (previewEnrollment as jest.Mock).mockResolvedValue({
        person: { name: 'Laura Gómez', hasBirthDate: true, isMinor: false, guardianName: null },
        alreadyEnrolled: false,
        activeElsewhere: [],
        accessUntil: null,
        warning: null,
        blockers: [],
      });
      (enrollFromChat as jest.Mock).mockResolvedValue({});
      await openFile();
      await fireEvent.press(
        await screen.findByRole('button', { name: copy.chat.continue.enroll(5) })
      );
      expect(previewEnrollment).toHaveBeenCalledWith('c-9', 'laura@x.co');
      await fireEvent.press(
        await screen.findByRole('button', {
          name: `${copy.chat.continue.confirm} · ${copy.chat.continue.enroll(5)}`,
        })
      );
      expect(enrollFromChat).toHaveBeenCalledWith('c-9', 'laura@x.co', 5);
    });

    it('lo que impide matricular se dice y no deja matricular', async () => {
      get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1', personName: 'L' }));
      (getChatFile as jest.Mock).mockResolvedValue(
        file({
          wantsToContinue: {
            requestId: 'r-1',
            cohort: { id: 'c-9', code: 'BACH', open: true },
            module: { position: 1, isFirst: true },
            handle: 'l@x.co',
            lastApprovedGrade: 7,
            components: 10,
          },
        })
      );
      (previewEnrollment as jest.Mock).mockResolvedValue({
        person: { name: 'L', hasBirthDate: false, isMinor: false, guardianName: null },
        alreadyEnrolled: false,
        activeElsewhere: [],
        accessUntil: null,
        warning: null,
        blockers: ['NO_BIRTH_DATE'],
      });
      await openFile();
      await fireEvent.press(
        await screen.findByRole('button', { name: copy.chat.continue.enroll(1) })
      );
      expect(await screen.findByText(copy.chat.continue.blockers.NO_BIRTH_DATE)).toBeTruthy();
      expect(
        screen.queryByRole('button', {
          name: `${copy.chat.continue.confirm} · ${copy.chat.continue.enroll(1)}`,
        })
      ).toBeNull();
    });

    it('fuera de las 24 h, la plantilla para retomar', async () => {
      get.mockResolvedValue({
        ...chat({ status: 'OPEN', assignedToId: 'staff-1', canReply: false }),
        canFollowUp: true,
      });
      (sendFollowUp as jest.Mock).mockResolvedValue({ sent: true });
      await open();
      await fireEvent.press(await screen.findByRole('button', { name: copy.chat.followUp.action }));
      expect(sendFollowUp).toHaveBeenCalledWith('c-1');
    });

    it('tocar su nombre arriba también abre la ficha', async () => {
      get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
      (getChatFile as jest.Mock).mockResolvedValue(file());
      await open();
      await fireEvent.press(await screen.findByRole('button', { name: /^Laura/ }));
      expect(await screen.findByText(copy.chat.file.unlinked)).toBeTruthy();
      expect(screen.getAllByRole('button', { name: copy.sheetClose }).length).toBeGreaterThan(0);
    });

    it('si su matrícula y su cartera no cargaron, lo dice en vez de «No tiene matrícula»', async () => {
      get.mockResolvedValue(
        chat({ status: 'OPEN', assignedToId: 'staff-1', personName: 'Laura Gómez' })
      );
      (getChatFile as jest.Mock).mockResolvedValue(file({ file: null }));
      await openFile();
      expect(await screen.findByText(copy.chat.file.fileFailed)).toBeTruthy();
      expect(screen.queryByText(copy.chat.file.noEnrollment)).toBeNull();
    });

    it('sin el grado aprobado no dice «Aprobó —.º»; de la comprobación se vuelve', async () => {
      get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1', personName: 'L' }));
      (getChatFile as jest.Mock).mockResolvedValue(
        file({
          wantsToContinue: {
            requestId: 'r-1',
            cohort: { id: 'c-9', code: 'BACH', open: true },
            module: { position: 1, isFirst: true },
            handle: 'l@x.co',
            lastApprovedGrade: null,
            components: 10,
          },
        })
      );
      (previewEnrollment as jest.Mock).mockResolvedValue({
        person: { name: 'L', hasBirthDate: true, isMinor: false, guardianName: null },
        alreadyEnrolled: false,
        activeElsewhere: [],
        accessUntil: null,
        warning: null,
        blockers: [],
      });
      await openFile();
      expect(
        await screen.findByText('Entra por el componente 1 (10 componentes) en BACH.')
      ).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.continue.enroll(1) }));
      await fireEvent.press(await screen.findByRole('button', { name: copy.chat.continue.back }));
      expect(
        await screen.findByRole('button', { name: copy.chat.continue.enroll(1) })
      ).toBeTruthy();
      expect(enrollFromChat).not.toHaveBeenCalled();
    });

    it('enviada la plantilla, el botón no vuelve: lo dice', async () => {
      get.mockResolvedValue({
        ...chat({ status: 'OPEN', assignedToId: 'staff-1', canReply: false }),
        canFollowUp: true,
      });
      (sendFollowUp as jest.Mock).mockResolvedValue({ sent: true });
      await open();
      await fireEvent.press(await screen.findByRole('button', { name: copy.chat.followUp.action }));
      expect(await screen.findByText(copy.chat.followUp.sent)).toBeTruthy();
      expect(screen.queryByRole('button', { name: copy.chat.followUp.action })).toBeNull();
    });

    it('si ya se envió hoy (desde la web u otro teléfono), tampoco se ofrece', async () => {
      get.mockResolvedValue({
        ...chat({ status: 'OPEN', assignedToId: 'staff-1', canReply: false }),
        canFollowUp: false,
        followedUp: true,
      });
      await open();
      expect(await screen.findByText(copy.chat.followUp.sent)).toBeTruthy();
      expect(screen.queryByText(copy.noReply)).toBeNull();
    });

    describe('plantillas (19/12)', () => {
      const tt = copy.chat.templates;
      const seguir = {
        id: 'r2',
        shortcut: 'seguir',
        title: '¿Seguimos?',
        body: '¿Te matriculo?',
        buttons: ['Sí', 'Todavía no'],
      };
      beforeEach(() => {
        (getQuickReplies as jest.Mock).mockResolvedValue({
          team: [
            {
              id: 'r1',
              shortcut: 'horario',
              title: 'Horario',
              body: 'Atendemos de 8 a 6.',
              buttons: [],
            },
            seguir,
          ],
          suggested: [{ id: 'requisitos', text: 'Necesitas tu documento.' }],
        });
        (replyToConversation as jest.Mock).mockResolvedValue(undefined);
      });
      const openTemplates = async (over: Partial<Conversation> = {}) => {
        get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1', ...over }));
        await open();
        await screen.findByText('Hola');
        await fireEvent.press(screen.getByRole('button', { name: copy.chat.more }));
        await fireEvent.press(screen.getByRole('button', { name: new RegExp(tt.entry) }));
      };

      it('elegir una con botones la pone en la caja, con los botones encima, y sale con ellos', async () => {
        await openTemplates();
        await fireEvent.changeText(screen.getByLabelText(copy.reply), '');
        expect(await screen.findByText(tt.team)).toBeTruthy();
        expect(screen.getByText(tt.bot)).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: tt.useLabel('¿Seguimos?') }));
        expect(screen.getByLabelText(copy.reply).props.value).toBe('¿Te matriculo?');
        expect(screen.getByText(tt.barTitle('¿Seguimos?'))).toBeTruthy();
        expect(screen.getByText('Sí · Todavía no')).toBeTruthy();
        // Con botones no hay nota de voz: lo dice la franja.
        expect(screen.getByText(tt.noVoice)).toBeTruthy();
        expect(screen.queryByRole('button', { name: copy.chat.voice.record })).toBeNull();
        await fireEvent.press(screen.getByRole('button', { name: copy.send }));
        expect(replyToConversation).toHaveBeenLastCalledWith('c-1', '¿Te matriculo?', null, [
          'Sí',
          'Todavía no',
        ]);
        expect(screen.queryByText(tt.barTitle('¿Seguimos?'))).toBeNull();
      });

      it('con algo escrito pregunta; «Añadir al final» lo conserva', async () => {
        await openTemplates();
        await fireEvent.changeText(screen.getByLabelText(copy.reply), 'Hola Laura');
        await fireEvent.press(await screen.findByRole('button', { name: tt.useLabel('Horario') }));
        expect(await screen.findByText(tt.replaceQuestion)).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: tt.append }));
        expect(screen.getByLabelText(copy.reply).props.value).toBe(
          'Hola Laura\n\nAtendemos de 8 a 6.'
        );
      });

      it('crear: el atajo sale del nombre, se ve cómo le llega y «Guardar y usar» la deja en la caja', async () => {
        (createTemplate as jest.Mock).mockResolvedValue({ id: 'r9' });
        await openTemplates();
        await fireEvent.changeText(screen.getByLabelText(copy.reply), '');
        await fireEvent.press(await screen.findByRole('button', { name: tt.add }));
        await fireEvent.changeText(await screen.findByLabelText(tt.name), '¿Empezamos ya?');
        expect(screen.getByLabelText(tt.shortcut).props.value).toBe('empezamos-ya');
        await fireEvent.changeText(screen.getByLabelText(tt.body), '¿Te inscribo hoy?');
        await fireEvent.press(screen.getByRole('button', { name: tt.addButton }));
        await fireEvent.changeText(screen.getByLabelText(tt.buttonLabel(1)), 'Sí');
        await fireEvent.press(screen.getByRole('button', { name: tt.addButton }));
        await fireEvent.changeText(screen.getByLabelText(tt.buttonLabel(2)), 'sí');
        expect(screen.getByText(tt.repeated)).toBeTruthy();
        expect(screen.getByRole('button', { name: tt.saveAndUse })).toBeDisabled();
        await fireEvent.changeText(screen.getByLabelText(tt.buttonLabel(2)), 'Mañana');
        expect(screen.getByText(tt.preview)).toBeTruthy();
        expect(screen.getByLabelText(tt.legend(['Sí', 'Mañana']))).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: tt.saveAndUse }));
        expect(createTemplate).toHaveBeenCalledWith({
          title: '¿Empezamos ya?',
          shortcut: 'empezamos-ya',
          body: '¿Te inscribo hoy?',
          buttons: ['Sí', 'Mañana'],
        });
        expect(await screen.findByText(tt.barTitle('¿Empezamos ya?'))).toBeTruthy();
        expect(screen.getByLabelText(copy.reply).props.value).toBe('¿Te inscribo hoy?');
      });

      it('editar y borrar, con confirmación que dice su nombre', async () => {
        (deleteTemplate as jest.Mock).mockResolvedValue({});
        await openTemplates();
        await fireEvent.press(
          await screen.findByRole('button', { name: tt.editLabel('¿Seguimos?') })
        );
        expect((await screen.findByLabelText(tt.shortcut)).props.value).toBe('seguir');
        // Al cambiar el nombre, el atajo guardado se queda.
        await fireEvent.changeText(screen.getByLabelText(tt.name), '¿Seguimos ya?');
        expect(screen.getByLabelText(tt.shortcut).props.value).toBe('seguir');
        await fireEvent.press(screen.getByRole('button', { name: tt.delete }));
        expect(await screen.findByText(tt.deleteQuestion('¿Seguimos?'))).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: tt.deleteConfirm }));
        expect(deleteTemplate).toHaveBeenCalledWith('r2');
        expect(await screen.findByText(tt.team)).toBeTruthy();
      });

      it('fuera de las 24 h se editan pero no se usan', async () => {
        await openTemplates({ canReply: false });
        expect(await screen.findByText(tt.cannotUse)).toBeTruthy();
        expect(screen.getByRole('button', { name: tt.useLabel('¿Seguimos?') })).toBeDisabled();
        await fireEvent.press(screen.getByRole('button', { name: tt.add }));
        expect(await screen.findByRole('button', { name: tt.save })).toBeTruthy();
        expect(screen.queryByRole('button', { name: tt.useWithoutSaving })).toBeNull();
      });

      it('«Editar» en la franja es para este mensaje: se usa sin guardar', async () => {
        await openTemplates();
        await fireEvent.changeText(screen.getByLabelText(copy.reply), '');
        await fireEvent.press(
          await screen.findByRole('button', { name: tt.useLabel('¿Seguimos?') })
        );
        await fireEvent.press(screen.getByRole('button', { name: tt.edit }));
        expect(await screen.findByText(tt.messageTitle)).toBeTruthy();
        await fireEvent.changeText(await screen.findByLabelText(tt.buttonLabel(2)), 'Más tarde');
        await fireEvent.press(screen.getByRole('button', { name: tt.useInMessage }));
        expect(await screen.findByText('Sí · Más tarde')).toBeTruthy();
        expect(createTemplate).not.toHaveBeenCalled();
      });

      it('si las plantillas no cargan, lo dice y deja reintentar', async () => {
        (getQuickReplies as jest.Mock).mockRejectedValueOnce(new Error('red'));
        await openTemplates();
        expect(await screen.findByText(tt.loadFailed)).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: copy.retry }));
        expect(await screen.findByText(tt.team)).toBeTruthy();
      });

      it('los botones puestos siguen ahí al salir del chat y volver, como lo escrito', async () => {
        await openTemplates();
        await fireEvent.changeText(screen.getByLabelText(copy.reply), '');
        await fireEvent.press(
          await screen.findByRole('button', { name: tt.useLabel('¿Seguimos?') })
        );
        await screen.unmount();
        await open();
        expect(await screen.findByText(tt.barTitle('¿Seguimos?'))).toBeTruthy();
        expect(screen.getByLabelText(copy.reply).props.value).toBe('¿Te matriculo?');
        await fireEvent.press(screen.getByRole('button', { name: tt.removeAll }));
        await fireEvent.changeText(screen.getByLabelText(copy.reply), '');
      });

      it('«/» con una plantilla con botones también los deja encima', async () => {
        get.mockResolvedValue(chat({ status: 'OPEN', assignedToId: 'staff-1' }));
        await open();
        await fireEvent.changeText(await screen.findByLabelText(copy.reply), '/seg');
        await fireEvent.press(
          await screen.findByRole('button', { name: copy.chat.quick.pick('seguir', '¿Seguimos?') })
        );
        expect(screen.getByText(tt.barTitle('¿Seguimos?'))).toBeTruthy();
        expect(screen.getByLabelText(copy.reply).props.value).toBe('¿Te matriculo?');
      });
    });

    it('trámites: link del certificado al chat y pedir el grado', async () => {
      get.mockResolvedValue({
        ...chat({ status: 'OPEN', assignedToId: 'staff-1' }),
        services: {
          open: [
            {
              id: 's-1',
              code: 'CE-001',
              kind: 'STUDY_CERTIFICATE',
              status: 'AWAITING_PAYMENT',
              pending: 30000,
              payable: true,
            },
          ],
          can: { STUDY_CERTIFICATE: true, GRADUATION: true },
          hasEmail: false,
        },
      });
      (sendServiceLink as jest.Mock).mockResolvedValue({});
      (requestService as jest.Mock).mockResolvedValue({});
      await open();
      await fireEvent.press(await screen.findByRole('button', { name: copy.chat.more }));
      expect(screen.getByText(/^Certificado · CE-001 · falta/)).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.charge.toChat }));
      expect(sendServiceLink).toHaveBeenCalledWith('c-1', 's-1', 'chat');
      await fireEvent.press(await screen.findByRole('button', { name: copy.chat.more }));
      await fireEvent.press(screen.getByRole('button', { name: copy.chat.services.askGraduation }));
      expect(requestService).toHaveBeenCalledWith('c-1', { kind: 'GRADUATION' });
    });
  });
});
