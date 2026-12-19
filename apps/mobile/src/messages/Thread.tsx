import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bubble,
  Button,
  feel,
  ListItem,
  Message,
  Row,
  Skeleton,
  Stack,
  Swap,
  Text,
  useTheme,
  useToast,
} from '@fluxus-ui/native';
import { Screen } from '@fluxus-ui/native/screen';
import { ApiError } from '../api';
import { copy } from '../copy';
import { setOpenChat } from '../push/push';
import { canCharge } from '../roles';
import { useSession } from '../SessionProvider';
import { Sheet } from '../ui/Sheet';
import { WebLink } from '../ui/WebLink';
import {
  closeConversation,
  createTemplate,
  deleteTemplate,
  getConversation,
  getQuickReplies,
  nameOf,
  replyToConversation,
  requestService,
  sendFollowUp,
  sendPaymentLink,
  sendServiceLink,
  sendVoiceNote,
  takeConversation,
  updateTemplate,
  type ChatMessage,
  type Conversation,
  type QuickReplies,
  type TemplateInput,
} from './api';
import { ChargeSheet, ServicesCard } from './ChargeSheet';
import { ChatBar, Composer, MoreButton, QuoteBar, QuoteBlock } from './Composer';
import {
  ButtonsBar,
  buttonsProblem,
  ReplyButtons,
  TemplateEditor,
  TemplateList,
  type Template,
} from './Templates';
import { FileSheet } from './FileSheet';
import { MediaMessage } from './MediaMessage';
import { VoiceBar } from './VoiceBar';
import { clock } from './time';
import { usePulse } from './usePulse';

const t = copy.chat;
/** A menos de esto del final, el chat sigue a lo último que llega. */
const NEAR_END = 48;

/** Lo escrito y sin enviar, por chat, mientras la app está abierta. */
const drafts = new Map<string, string>();

/** Los botones que llevará el próximo mensaje (19/12), por chat, como lo escrito. */
interface Attached {
  title: string | null;
  buttons: string[];
}
const attachedByChat = new Map<string, Attached>();

/** Un mensaje que salió del teléfono y aún no está en el chat del servidor. */
interface Pending {
  key: string;
  body: string;
  failed: boolean;
  /** La nota de voz grabada (18/12): el archivo en el teléfono. */
  voice?: string;
  /** Lo que cita (18/12). */
  quote?: Quote | null;
  /** Botones de respuesta (19/12). */
  buttons?: string[];
}

/** El mensaje al que se responde: su id para el servidor y lo que se ve encima. */
interface Quote {
  id: string;
  author: string;
  body: string;
}

/** Quién escribió un mensaje, como se cita: la persona, el bot o quien atiende. */
const authorOf = (message: ChatMessage, them: string) =>
  message.inbound ? them : message.fromBot ? copy.bot : (message.authorName ?? copy.you);

/** El texto que se cita: el del mensaje, o qué archivo es. */
const quotedText = (message: ChatMessage) =>
  message.media && /^\[\w+\]$/.test(message.body)
    ? message.media.type === 'audio'
      ? t.voice.note
      : copy.photo
    : message.body;

function ChatBubble({
  message,
  them,
  onQuote,
}: {
  message: ChatMessage;
  them: string;
  /** Con él, mantener pulsado cita el mensaje (18/12). */
  onQuote?: (message: ChatMessage) => void;
}) {
  const who = message.inbound
    ? null
    : message.fromBot
      ? copy.bot
      : (message.authorName ?? copy.you);
  // El texto `[audio]` es el marcador del archivo: con el archivo a la vista no se repite.
  const body = message.media && /^\[\w+\]$/.test(message.body) ? '' : message.body;
  const bubble = (
    <Bubble
      side={message.inbound ? 'start' : 'end'}
      author={who ?? undefined}
      meta={clock(message.at)}
    >
      {message.replyTo && (
        <QuoteBlock
          author={message.replyTo.inbound ? them : t.quote.team}
          body={message.replyTo.body}
        />
      )}
      {message.media && <MediaMessage media={message.media} />}
      {body !== '' && <Text>{body}</Text>}
      {message.buttons && message.buttons.length > 0 && <ReplyButtons titles={message.buttons} />}
    </Bubble>
  );
  if (!onQuote) return bubble;
  // Como en WhatsApp: mantener pulsado responde; el lector de pantalla lo tiene como acción.
  return (
    <Pressable
      onLongPress={() => {
        void feel('selection');
        onQuote(message);
      }}
      delayLongPress={350}
      accessibilityHint={t.quote.hint}
      accessibilityActions={[{ name: 'reply', label: t.quote.action }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'reply' && onQuote(message)}
    >
      {bubble}
    </Pressable>
  );
}

/** Un chat (reference/03-ui/movil.md, M1): los mensajes arriba y la franja de escribir pegada al teclado. */
export function Thread({ id }: { id: string }) {
  const theme = useTheme();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { state } = useSession();
  const [chat, setChat] = useState<Conversation | null>(null);
  const [failed, setFailed] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [draft, setDraftState] = useState(() => drafts.get(id) ?? '');
  // Las respuestas rápidas (15/12): una vez por chat abierto; si fallan, el chat sigue igual.
  const [quick, setQuick] = useState<QuickReplies | null>(null);
  const [quickFailed, setQuickFailed] = useState(false);
  const refreshTemplates = useCallback(
    () =>
      getQuickReplies().then(
        (next) => {
          setQuick(next);
          setQuickFailed(false);
        },
        () => setQuickFailed(true)
      ),
    []
  );
  useEffect(() => {
    void refreshTemplates();
  }, [refreshTemplates]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [more, setMore] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [recording, setRecording] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  // Plantillas (19/12): páginas de la hoja de «+» y los botones que llevará el próximo mensaje.
  const [page, setPage] = useState<'menu' | 'templates' | 'editor' | 'replace'>('menu');
  const [editing, setEditing] = useState<Template | null>(null);
  // El editor abierto desde la franja: es para este mensaje antes que para guardar.
  const [forMessage, setForMessage] = useState(false);
  const [pendingUse, setPendingUse] = useState<Template | null>(null);
  const [attached, setAttachedState] = useState<Attached | null>(
    () => attachedByChat.get(id) ?? null
  );
  function setAttached(next: Attached | null) {
    if (next) attachedByChat.set(id, next);
    else attachedByChat.delete(id);
    setAttachedState(next);
  }
  const [fileOpen, setFileOpen] = useState(false);
  // La plantilla sale una vez al día: enviada, el botón no vuelve hasta que responda.
  const [followedUp, setFollowedUp] = useState(false);
  const toast = useToast();
  const me = state.kind === 'in' ? state.me.person.id : null;
  const charges = state.kind === 'in' && canCharge(state.me);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const atEnd = useRef(true);
  const shown = useRef(false);

  const load = useCallback(
    () =>
      getConversation(id).then(
        (next) => {
          setChat(next);
          setFailed(false);
        },
        () => setFailed(true)
      ),
    [id]
  );
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );
  // Mientras está a la vista, su aviso no suena.
  useFocusEffect(
    useCallback(() => {
      setOpenChat(id);
      return () => setOpenChat(null);
    }, [id])
  );
  usePulse(id, () => void load());

  // Al abrir el teclado, lo último sigue a la vista, si se estaba viendo.
  useEffect(() => {
    const opened = Keyboard.addListener('keyboardDidShow', () => {
      if (atEnd.current) scroll.current?.scrollToEnd({ animated: true });
    });
    return () => opened.remove();
  }, []);

  function setDraft(text: string) {
    if (text === '') drafts.delete(id);
    else drafts.set(id, text);
    setDraftState(text);
  }

  /** Lo pulsado espera esta promesa; si falla, el botón lo enseña y el aviso dice por qué. */
  async function act(action: () => Promise<unknown>) {
    setProblem(null);
    try {
      await action();
    } catch (error) {
      // CONFLICT trae el motivo del servidor: quién lo tiene, o que pasaron 24 h.
      setProblem(
        error instanceof ApiError && error.status === 409 ? error.message : copy.actionFailed
      );
      throw error;
    }
    await load();
  }

  async function deliver(item: Pending) {
    setPending((list) => list.map((p) => (p.key === item.key ? { ...p, failed: false } : p)));
    try {
      const replyToId = item.quote?.id ?? null;
      await (item.voice
        ? sendVoiceNote(id, item.voice, replyToId)
        : replyToConversation(id, item.body, replyToId, item.buttons ?? []));
    } catch (error) {
      setPending((list) => list.map((p) => (p.key === item.key ? { ...p, failed: true } : p)));
      if (error instanceof ApiError && error.status === 409) setProblem(error.message);
      return;
    }
    await load();
    setPending((list) => list.filter((p) => p.key !== item.key));
  }

  // Como en WhatsApp: el mensaje sale al instante y el campo queda libre; si falla, se reintenta.
  function sendDraft() {
    const body = draft.trim();
    const titles = attached?.buttons ?? [];
    if (!body || buttonsProblem(titles)) return;
    setDraft('');
    setAttached(null);
    setProblem(null);
    atEnd.current = true;
    const item = { key: `local-${Date.now()}`, body, failed: false, quote, buttons: titles };
    setQuote(null);
    setPending((list) => [...list, item]);
    void deliver(item);
  }

  /** La plantilla a la caja: el texto para ajustarlo y los botones encima; no se envía. */
  function applyTemplate(item: Template, how: 'replace' | 'append') {
    setDraft(how === 'append' ? `${draft.trimEnd()}\n\n${item.body}` : item.body);
    if (item.buttons.length > 0)
      setAttached({ title: item.id ? item.title : item.title || null, buttons: item.buttons });
    else if (how === 'replace') setAttached(null);
    setPendingUse(null);
    setMore(false);
    void feel('selection');
  }

  // Si ya hay algo escrito, pregunta antes de pisarlo.
  function pickTemplate(item: Template) {
    const written = draft.trim();
    if (written && written !== item.body.trim()) {
      setPendingUse(item);
      setPage('replace');
    } else applyTemplate(item, 'replace');
  }

  function openEditor(item: Template | null, fromDraft = false, message = false) {
    setForMessage(message);
    setEditing(
      item ?? {
        id: null,
        title: attached?.title ?? '',
        shortcut: '',
        body: fromDraft ? draft : '',
        buttons: fromDraft ? (attached?.buttons ?? []) : [],
      }
    );
    setPage('editor');
  }

  async function saveTemplate(input: TemplateInput, use: boolean) {
    const saved = editing?.id
      ? await updateTemplate(editing.id, input)
      : await createTemplate(input);
    await refreshTemplates();
    toast({ title: t.templates.saved, tone: 'success' });
    if (use) applyTemplate({ ...input, id: saved.id ?? editing?.id ?? null }, 'replace');
    else setPage('templates');
  }

  async function removeTemplate() {
    if (!editing?.id) return;
    await deleteTemplate(editing.id);
    await refreshTemplates();
    toast({ title: t.templates.deleted, tone: 'success' });
    setPage('templates');
  }

  function sendVoice(uri: string) {
    setRecording(false);
    setProblem(null);
    atEnd.current = true;
    const item = {
      key: `local-${Date.now()}`,
      body: t.voice.note,
      failed: false,
      voice: uri,
      quote,
    };
    setQuote(null);
    setPending((list) => [...list, item]);
    void deliver(item);
  }

  /** Una acción de la hoja «+» (18/12): el resultado o el motivo, en un aviso encima de la hoja. */
  async function sheetAct(action: () => Promise<unknown>, ok: string) {
    try {
      await act(action);
    } catch (error) {
      // La hoja tapa el aviso del chat: el motivo sale encima.
      toast({
        title:
          error instanceof ApiError && error.status < 500 && error.status > 0
            ? error.message
            : copy.actionFailed,
        tone: 'danger',
      });
      throw error;
    }
    setMore(false);
    toast({ title: ok, tone: 'success' });
  }

  /** El link de Bold (18/12): al chat queda como un mensaje; al correo, lo dice un aviso. */
  const charge = (delivery: 'chat' | 'email', components?: number) =>
    sheetAct(
      () => sendPaymentLink(id, delivery, components),
      delivery === 'chat' ? t.charge.inChat : t.charge.emailed
    );

  const mine = chat?.status === 'OPEN' && chat.assignedToId === me;
  const takenByOther = chat?.status === 'OPEN' && !mine;
  const them = chat ? nameOf(chat) : '';
  const canQuote = Boolean(mine && chat?.canReply);
  const quoteBar = quote && canQuote && (
    <QuoteBar author={quote.author} body={quote.body} onCancel={() => setQuote(null)} />
  );
  const openMore = () => {
    setConfirming(false);
    setPage('menu');
    setMore(true);
  };
  const canUse = Boolean(mine && chat?.canReply && !recording);
  const sheetTitle =
    page === 'menu'
      ? t.more
      : page === 'editor'
        ? forMessage
          ? t.templates.messageTitle
          : editing?.id
            ? t.templates.editTitle
            : t.templates.newTitle
        : t.templates.title;

  return (
    <Screen padded={false}>
      <Row
        style={{
          gap: theme.size['space.2'],
          paddingHorizontal: theme.size['space.2'],
          paddingVertical: theme.size['space.1'],
          borderBottomWidth: 1,
          borderBottomColor: theme.color['border.default'],
        }}
      >
        <Button variant="ghost" onPress={() => router.back()}>
          {copy.back}
        </Button>
        {/* Como en WhatsApp: tocar el nombre abre su ficha. */}
        <Pressable
          role="button"
          disabled={!chat}
          accessibilityHint={chat ? t.file.hint : undefined}
          onPress={() => setFileOpen(true)}
          style={({ pressed }) => ({
            flex: 1,
            justifyContent: 'center',
            minHeight: theme.size['target.min'],
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text weight="medium" numberOfLines={1}>
            {chat ? nameOf(chat) : copy.inbox}
          </Text>
          {chat && (
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {takenByOther && chat.assignedToName
                ? copy.attendedBy(chat.assignedToName)
                : copy.status[chat.status]}
            </Text>
          )}
        </Pressable>
        {chat && (
          <Button variant="ghost" onPress={() => setFileOpen(true)}>
            {t.file.open}
          </Button>
        )}
      </Row>
      {/* `padding` también en Android (borde a borde); el desfase suma el área segura de arriba, que su `y` no cuenta. */}
      <KeyboardAvoidingView
        testID="chat-keyboard"
        behavior="padding"
        keyboardVerticalOffset={top}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{
            padding: theme.size['layout.gutter'],
            gap: theme.size['space.3'],
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          scrollEventThrottle={64}
          onScroll={({ nativeEvent: e }) => {
            atEnd.current =
              e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - NEAR_END;
          }}
          onContentSizeChange={() => {
            if (!atEnd.current) return;
            scroll.current?.scrollToEnd({ animated: shown.current });
            shown.current = true;
          }}
        >
          {!chat && failed && (
            <>
              <Message tone="danger">{copy.loadFailed}</Message>
              <Button variant="secondary" onPress={load}>
                {copy.retry}
              </Button>
            </>
          )}
          {!chat && !failed && (
            <Stack>
              <Skeleton height={64} />
              <Skeleton height={64} />
            </Stack>
          )}
          {chat?.messages.map((message) => (
            <ChatBubble
              key={message.id}
              message={message}
              them={them}
              onQuote={
                canQuote
                  ? (m) => setQuote({ id: m.id, author: authorOf(m, them), body: quotedText(m) })
                  : undefined
              }
            />
          ))}
          {pending.map((item) => (
            <View key={item.key} style={{ gap: theme.size['space.1'] }}>
              <Bubble
                side="end"
                author={copy.you}
                meta={item.failed ? t.failed : t.sending}
                status={item.failed ? 'failed' : 'sending'}
              >
                {item.quote && <QuoteBlock author={item.quote.author} body={item.quote.body} />}
                <Text>{item.body}</Text>
                {item.buttons && item.buttons.length > 0 && <ReplyButtons titles={item.buttons} />}
              </Bubble>
              {item.failed && (
                <Button
                  variant="ghost"
                  style={{ alignSelf: 'flex-end' }}
                  onPress={() => deliver(item)}
                >
                  {copy.retry}
                </Button>
              )}
            </View>
          ))}
          {problem && <Message tone="danger">{problem}</Message>}
        </ScrollView>
        {quoteBar}
        {attached && canUse && (
          <ButtonsBar
            title={attached.title}
            buttons={attached.buttons}
            onEdit={() => {
              setConfirming(false);
              openEditor(null, true, true);
              setMore(true);
            }}
            onRemove={() => setAttached(null)}
          />
        )}
        {chat && mine && chat.canReply && recording && (
          <VoiceBar onSend={sendVoice} onClose={() => setRecording(false)} />
        )}
        {chat && mine && chat.canReply && !recording && (
          <Composer
            value={draft}
            onChange={setDraft}
            onSend={sendDraft}
            onMore={openMore}
            // Con botones, el mensaje lleva texto: no hay nota de voz (la franja lo dice).
            onRecord={
              attached
                ? undefined
                : () => {
                    Keyboard.dismiss();
                    setRecording(true);
                  }
            }
            quick={quick}
            onPick={(pick) =>
              applyTemplate(
                {
                  id: pick.key.startsWith('team:') ? pick.key.slice(5) : null,
                  title: pick.label,
                  shortcut: pick.shortcut,
                  body: pick.text,
                  buttons: pick.buttons,
                },
                'replace'
              )
            }
          />
        )}
        {chat && mine && !chat.canReply && (
          <ChatBar>
            <MoreButton onPress={openMore} />
            {followedUp || chat.followedUp ? (
              <Message tone="success" style={{ flex: 1 }}>
                {t.followUp.sent}
              </Message>
            ) : chat.canFollowUp ? (
              <Stack gap="1" style={{ flex: 1 }}>
                <Button
                  variant="primary"
                  onPress={async () => {
                    await act(() => sendFollowUp(id));
                    setFollowedUp(true);
                    void feel('success');
                  }}
                >
                  {t.followUp.action}
                </Button>
                <Text variant="caption" tone="muted">
                  {t.followUp.hint}
                </Text>
              </Stack>
            ) : (
              <Message tone="warning" style={{ flex: 1 }}>
                {copy.noReply}
              </Message>
            )}
          </ChatBar>
        )}
        {chat && !mine && (
          <ChatBar>
            <MoreButton onPress={openMore} />
            {takenByOther ? (
              <Text tone="muted" style={{ flex: 1, alignSelf: 'center' }}>
                {t.readOnly}
              </Text>
            ) : (
              <Button
                variant="primary"
                style={{ flex: 1 }}
                onPress={() => act(() => takeConversation(id))}
              >
                {copy.take}
              </Button>
            )}
          </ChatBar>
        )}
      </KeyboardAvoidingView>
      {chat && (
        <Sheet
          open={fileOpen}
          onClose={() => setFileOpen(false)}
          title={t.file.title(nameOf(chat))}
        >
          {fileOpen && <FileSheet chat={chat} onChanged={load} />}
        </Sheet>
      )}
      <Sheet open={more} onClose={() => setMore(false)} title={sheetTitle}>
        <Swap id={page}>
          {page === 'templates' ? (
            <TemplateList
              quick={quick}
              draft={draft}
              canUse={canUse}
              onBack={() => setPage('menu')}
              onUse={pickTemplate}
              onEdit={(item) => openEditor(item)}
              onNew={(fromDraft) => openEditor(null, fromDraft)}
              failed={quickFailed}
              onRetry={refreshTemplates}
            />
          ) : page === 'editor' && editing ? (
            <TemplateEditor
              key={editing.id ?? 'new'}
              initial={editing}
              quote={quote && canQuote ? quote : null}
              canUse={canUse}
              onBack={() => setPage('templates')}
              onSave={saveTemplate}
              onUse={(item) => applyTemplate(item, 'replace')}
              onDelete={editing.id ? removeTemplate : undefined}
              forMessage={forMessage}
            />
          ) : page === 'replace' && pendingUse ? (
            <Stack gap="3">
              <Text>{t.templates.replaceQuestion}</Text>
              <Button variant="primary" onPress={() => applyTemplate(pendingUse, 'replace')}>
                {t.templates.replace}
              </Button>
              <Button variant="secondary" onPress={() => applyTemplate(pendingUse, 'append')}>
                {t.templates.append}
              </Button>
              <Button variant="ghost" onPress={() => setPage('templates')}>
                {t.templates.cancel}
              </Button>
            </Stack>
          ) : (
            <Stack gap="3">
              <ListItem
                title={t.templates.entry}
                description={t.templates.entryHint}
                trailing={<Text tone="muted">›</Text>}
                onPress={() => setPage('templates')}
              />
              {mine && charges && chat && (
                <ChargeSheet
                  charge={chat.charge}
                  quick={chat.quick}
                  canChat={chat.canReply}
                  onSend={charge}
                />
              )}
              {mine &&
                charges &&
                chat?.services &&
                (chat.services.open.length > 0 ||
                  chat.services.can.STUDY_CERTIFICATE ||
                  chat.services.can.GRADUATION) && (
                  <ServicesCard
                    services={chat.services}
                    canChat={chat.canReply}
                    onLink={(requestId, delivery) =>
                      sheetAct(
                        () => sendServiceLink(id, requestId, delivery),
                        delivery === 'chat' ? t.charge.inChat : t.charge.emailed
                      )
                    }
                    onRequest={(input) =>
                      sheetAct(() => requestService(id, input), t.services.created)
                    }
                  />
                )}
              {mine && (
                <Swap id={confirming ? 'confirm' : 'ask'}>
                  {confirming ? (
                    <Stack gap="2">
                      <Text>{t.closeQuestion}</Text>
                      <Row wrap>
                        <Button
                          variant="danger"
                          onPress={async () => {
                            await act(() => closeConversation(id));
                            setMore(false);
                          }}
                        >
                          {t.confirmClose}
                        </Button>
                        <Button variant="ghost" onPress={() => setConfirming(false)}>
                          {copy.requests.actions.cancel}
                        </Button>
                      </Row>
                    </Stack>
                  ) : (
                    <Button variant="secondary" onPress={() => setConfirming(true)}>
                      {copy.close}
                    </Button>
                  )}
                </Swap>
              )}
              <WebLink path={`/mensajes/${id}`}>{copy.doOnWeb}</WebLink>
            </Stack>
          )}
        </Swap>
      </Sheet>
    </Screen>
  );
}
