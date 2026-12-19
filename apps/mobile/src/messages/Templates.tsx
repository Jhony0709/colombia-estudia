import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { close } from '@fluxus-ui/icons';
import {
  Button,
  Message,
  Row,
  SearchField,
  Stack,
  Swap,
  Text,
  TextField,
  useTheme,
} from '@fluxus-ui/native';
import { Icon } from '@fluxus-ui/native/icon';
import { ApiError } from '../api';
import { copy } from '../copy';
import { QuoteBlock } from './Composer';
import type { QuickReplies, TemplateInput } from './api';

const t = copy.chat.templates;
/** Lo que deja WhatsApp (features/messaging/channels.ts de la web). */
export const MAX_BUTTONS = 3;
export const MAX_TITLE = 20;

const clean = (buttons: string[]) => buttons.map((b) => b.trim()).filter(Boolean);
const repeated = (buttons: string[]) => {
  const titles = clean(buttons).map((b) => b.toLowerCase());
  return new Set(titles).size < titles.length;
};

/** El atajo que sale del nombre mientras no se escriba uno: «¿Seguimos?» → «seguimos». */
export const shortcutOf = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);

/** Una plantilla lista para la caja: el texto y sus botones. */
export interface Template {
  /** Nula en las del bot y en lo que no se ha guardado. */
  id: string | null;
  title: string;
  shortcut: string;
  body: string;
  buttons: string[];
}

/** Las del equipo y las sugeridas del bot, en el orden de la lista. */
export function templatesOf(quick: QuickReplies | null): { team: Template[]; bot: Template[] } {
  if (!quick) return { team: [], bot: [] };
  return {
    team: quick.team.map((r) => ({ ...r, buttons: r.buttons ?? [] })),
    bot: quick.suggested.map((r) => ({
      id: null,
      title: copy.chat.quick.items[r.id] ?? r.id,
      shortcut: r.id.replace(/_/g, '-'),
      body: r.text,
      buttons: [],
    })),
  };
}

/**
 * Los botones bajo un mensaje, como los pinta WhatsApp: uno por fila, a todo el ancho, separados
 * por una raya. En el chat y en la vista previa.
 */
export function ReplyButtons({ titles }: { titles: string[] }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={t.legend(titles)}
      style={{ marginTop: theme.size['space.1'] }}
    >
      {titles.map((title, i) => (
        <View
          key={`${i}-${title}`}
          style={{
            alignItems: 'center',
            paddingVertical: theme.size['space.2'],
            borderTopWidth: 1,
            borderTopColor: theme.color['border.default'],
          }}
        >
          <Text tone="accent" weight="medium" numberOfLines={1}>
            {title}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** «Así le llega por WhatsApp»: la burbuja con el texto y sus botones. */
function Preview({
  body,
  buttons,
  quote,
}: {
  body: string;
  buttons: string[];
  quote: { author: string; body: string } | null;
}) {
  const theme = useTheme();
  const titles = clean(buttons);
  return (
    <Stack gap="2">
      <Text variant="caption" tone="muted">
        {t.preview}
      </Text>
      <View
        style={{
          padding: theme.size['space.3'],
          borderRadius: theme.size['radius.card'],
          backgroundColor: theme.color['surface.sunken'],
        }}
      >
        <View
          style={{
            alignSelf: 'flex-start',
            width: '88%',
            gap: theme.size['space.1'],
            paddingTop: theme.size['space.3'],
            paddingHorizontal: theme.size['space.3'],
            paddingBottom: titles.length > 0 ? 0 : theme.size['space.3'],
            borderRadius: theme.size['radius.card'],
            borderBottomStartRadius: theme.size['radius.1'],
            borderWidth: 1,
            borderColor: theme.color['border.default'],
            backgroundColor: theme.color['surface.raised'],
          }}
        >
          {quote && <QuoteBlock author={quote.author} body={quote.body} />}
          <Text tone={body.trim() ? 'default' : 'muted'}>{body.trim() || t.bodyExample}</Text>
          {titles.length > 0 && <ReplyButtons titles={titles} />}
        </View>
      </View>
    </Stack>
  );
}

/** «‹ Volver» arriba de una página de la hoja. */
function Back({ onPress, label = copy.back }: { onPress: () => void; label?: string }) {
  return (
    <Button variant="ghost" onPress={onPress} style={{ alignSelf: 'flex-start' }}>
      {`‹ ${label}`}
    </Button>
  );
}

/** Una fila: tocarla la usa; el lápiz, aparte, la edita (y el lector lo tiene como acción). */
function TemplateRow({
  item,
  disabled,
  onUse,
  onEdit,
}: {
  item: Template;
  disabled: boolean;
  onUse: () => void;
  onEdit?: () => void;
}) {
  const theme = useTheme();
  const s = theme.size;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.color['border.default'],
        borderRadius: s['radius.card'],
      }}
    >
      <Pressable
        role="button"
        disabled={disabled}
        aria-label={t.useLabel(item.title)}
        accessibilityHint={
          item.buttons.length > 0 ? `${item.body}. ${t.legend(item.buttons)}` : item.body
        }
        accessibilityActions={onEdit ? [{ name: 'edit', label: t.edit }] : undefined}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'edit' && onEdit?.()}
        onPress={onUse}
        style={({ pressed }) => ({
          flex: 1,
          gap: s['space.1'],
          minHeight: s['target.min'],
          paddingHorizontal: s['space.3'],
          paddingVertical: s['space.2'],
          opacity: disabled ? 0.55 : 1,
          backgroundColor: pressed ? theme.color['surface.sunken'] : undefined,
          borderRadius: s['radius.card'],
        })}
      >
        <Text weight="medium" numberOfLines={1}>
          {item.title}
          <Text tone="muted">{`  /${item.shortcut}`}</Text>
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {item.body}
        </Text>
        {item.buttons.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s['space.1'] }}>
            {item.buttons.map((b) => (
              <View
                key={b}
                style={{
                  borderWidth: 1,
                  borderColor: theme.color['border.default'],
                  borderRadius: s['radius.control'],
                  paddingHorizontal: s['space.2'],
                }}
              >
                <Text variant="caption" tone="accent">
                  {b}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Pressable>
      {onEdit && (
        <Button variant="ghost" aria-label={t.editLabel(item.title)} onPress={onEdit}>
          {t.edit}
        </Button>
      )}
    </View>
  );
}

/**
 * «Plantillas» (19/12), la página de la hoja de «+»: buscar, usar (el texto va a la caja y los
 * botones quedan encima), editar las del equipo y crear una nueva, también con lo ya escrito.
 */
export function TemplateList({
  quick,
  draft,
  canUse,
  onBack,
  onUse,
  onEdit,
  onNew,
  failed = false,
  onRetry,
}: {
  quick: QuickReplies | null;
  /** No se pudieron cargar: lo dice y deja reintentar. */
  failed?: boolean;
  onRetry?: () => Promise<unknown>;
  /** Lo escrito en la caja: con texto, se ofrece guardarlo. */
  draft: string;
  /** Solo quien tomó el chat, dentro de las 24 h. */
  canUse: boolean;
  onBack: () => void;
  onUse: (item: Template) => void;
  onEdit: (item: Template) => void;
  onNew: (fromDraft: boolean) => void;
}) {
  const [query, setQuery] = useState('');
  const { team, bot } = templatesOf(quick);
  const q = query.trim().toLowerCase().replace(/^\//, '');
  const match = (item: Template) =>
    !q ||
    [item.title, item.shortcut, item.body, ...item.buttons].some((s) =>
      s.toLowerCase().includes(q)
    );
  const shownTeam = team.filter(match);
  const shownBot = bot.filter(match);
  return (
    <Stack gap="3">
      <Back onPress={onBack} />
      {!canUse && <Message tone="info">{t.cannotUse}</Message>}
      {(team.length + bot.length > 4 || q) && (
        <SearchField
          label={t.search}
          placeholder={t.search}
          clearLabel={t.clear}
          value={query}
          onChangeText={setQuery}
        />
      )}
      {draft.trim() !== '' && !q && (
        <Button variant="secondary" onPress={() => onNew(true)}>
          {t.saveDraft}
        </Button>
      )}
      {quick === null &&
        (failed ? (
          <Stack gap="2">
            <Message tone="danger">{t.loadFailed}</Message>
            {onRetry && (
              <Button variant="secondary" onPress={onRetry}>
                {copy.retry}
              </Button>
            )}
          </Stack>
        ) : (
          <Text tone="muted">{t.loading}</Text>
        ))}
      {shownTeam.length > 0 && (
        <Stack gap="2">
          <Text variant="caption" tone="muted" weight="medium">
            {t.team}
          </Text>
          {shownTeam.map((item) => (
            <TemplateRow
              key={item.id}
              item={item}
              disabled={!canUse}
              onUse={() => onUse(item)}
              onEdit={() => onEdit(item)}
            />
          ))}
        </Stack>
      )}
      {quick && team.length === 0 && !q && <Text tone="muted">{t.empty}</Text>}
      {shownBot.length > 0 && (
        <Stack gap="2">
          <Text variant="caption" tone="muted" weight="medium">
            {t.bot}
          </Text>
          {shownBot.map((item) => (
            <TemplateRow
              key={item.shortcut}
              item={item}
              disabled={!canUse}
              onUse={() => onUse(item)}
            />
          ))}
        </Stack>
      )}
      {q && shownTeam.length + shownBot.length === 0 && <Text tone="muted">{t.noMatches}</Text>}
      <Button variant="primary" onPress={() => onNew(false)}>
        {t.add}
      </Button>
    </Stack>
  );
}

/** El motivo del servidor (atajo repetido, 409) o el genérico. */
const reason = (error: unknown) =>
  error instanceof ApiError && error.status >= 400 && error.status < 500
    ? error.message
    : copy.actionFailed;

/**
 * Crear o editar una plantilla (19/12), con su vista previa. Desde el chat, guardarla la usa; y se
 * puede usar sin guardar. Borrar pide confirmarlo en línea, con su nombre.
 */
export function TemplateEditor({
  initial,
  quote,
  canUse,
  onBack,
  onSave,
  onUse,
  onDelete,
  forMessage = false,
}: {
  initial: Template;
  quote: { author: string; body: string } | null;
  canUse: boolean;
  /** Abierto desde la franja de botones: lo principal es usarlo en este mensaje, no guardarlo. */
  forMessage?: boolean;
  onBack: () => void;
  onSave: (input: TemplateInput, use: boolean) => Promise<unknown>;
  onUse: (item: Template) => void;
  onDelete?: () => Promise<unknown>;
}) {
  const theme = useTheme();
  const [title, setTitle] = useState(initial.title);
  const [shortcut, setShortcut] = useState(initial.shortcut || shortcutOf(initial.title));
  // El atajo sigue al nombre hasta que se escribe a mano (o si ya tenía uno).
  const [ownShortcut, setOwnShortcut] = useState(initial.shortcut !== '');
  const [body, setBody] = useState(initial.body);
  const [buttons, setButtons] = useState(initial.buttons);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const dupes = repeated(buttons);
  const titles = clean(buttons);
  const missing = !body.trim()
    ? t.needBody
    : !title.trim()
      ? t.needTitle
      : !/^[a-z0-9-]{2,30}$/.test(shortcut)
        ? t.needShortcut
        : null;
  const input: TemplateInput = {
    title: title.trim(),
    shortcut,
    body: body.trim(),
    buttons: titles,
  };
  const save = async (use: boolean) => {
    setError(null);
    try {
      await onSave(input, use);
    } catch (e) {
      setError(reason(e));
      throw e;
    }
  };

  return (
    <Stack gap="4">
      <Back onPress={onBack} label={t.title} />
      <TextField
        label={t.name}
        value={title}
        maxLength={60}
        onChangeText={(next) => {
          setTitle(next);
          if (!ownShortcut) setShortcut(shortcutOf(next));
        }}
      />
      <TextField
        label={t.shortcut}
        hint={t.shortcutHint}
        value={shortcut}
        maxLength={30}
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={(next) => {
          setOwnShortcut(true);
          setShortcut(next.toLowerCase().replace(/^\//, ''));
        }}
      />
      <TextField
        label={t.body}
        placeholder={t.bodyExample}
        value={body}
        onChangeText={setBody}
        rows={3}
        maxLength={4000}
      />
      <Stack gap="2">
        <Text variant="caption" weight="medium">
          {t.buttons}
        </Text>
        <Text variant="caption" tone="muted">
          {t.buttonsHint}
        </Text>
        {buttons.map((value, i) => (
          <View
            key={i}
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.size['space.2'] }}
          >
            <TextField
              style={{ flex: 1 }}
              label={t.buttonLabel(i + 1)}
              labelHidden
              placeholder={t.examples[i]}
              value={value}
              maxLength={MAX_TITLE}
              autoFocus={value === '' && i === buttons.length - 1}
              onChangeText={(next) => setButtons(buttons.map((b, j) => (j === i ? next : b)))}
              trailing={
                <Text variant="caption" tone="muted" aria-hidden>
                  {`${value.length}/${MAX_TITLE}`}
                </Text>
              }
            />
            <Button
              variant="ghost"
              aria-label={t.removeButton(i + 1)}
              onPress={() => setButtons(buttons.filter((_, j) => j !== i))}
              style={{ paddingHorizontal: theme.size['space.2'] }}
            >
              <Icon icon={close} />
            </Button>
          </View>
        ))}
        {dupes && (
          <Text
            variant="caption"
            accessibilityLiveRegion="polite"
            style={{ color: theme.color['state.danger.text'] }}
          >
            {t.repeated}
          </Text>
        )}
        {buttons.length < MAX_BUTTONS && (
          <Button
            variant="ghost"
            onPress={() => setButtons([...buttons, ''])}
            style={{ alignSelf: 'flex-start' }}
          >
            {t.addButton}
          </Button>
        )}
      </Stack>
      <Preview body={body} buttons={buttons} quote={canUse ? quote : null} />
      {error && <Message tone="danger">{error}</Message>}
      {forMessage && canUse ? (
        <Stack gap="2">
          <Button
            variant="primary"
            disabled={dupes || !body.trim()}
            onPress={() => onUse({ ...initial, title: title.trim(), body, buttons: titles })}
          >
            {t.useInMessage}
          </Button>
          <Button variant="ghost" disabled={dupes || missing !== null} onPress={() => save(true)}>
            {t.saveAsTemplate}
          </Button>
          {missing && missing !== t.needBody && (
            <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
              {t.toSave(missing)}
            </Text>
          )}
        </Stack>
      ) : (
        <Stack gap="2">
          <Button
            variant="primary"
            disabled={dupes || missing !== null}
            onPress={() => save(canUse)}
          >
            {canUse ? t.saveAndUse : t.save}
          </Button>
          {missing && (
            <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
              {missing}
            </Text>
          )}
          {canUse && (
            <Button
              variant="ghost"
              disabled={dupes || !body.trim()}
              onPress={() => onUse({ ...initial, title: title.trim(), body, buttons: titles })}
            >
              {t.useWithoutSaving}
            </Button>
          )}
        </Stack>
      )}
      {onDelete && (
        <Swap id={deleting ? 'confirm' : 'ask'}>
          {deleting ? (
            <Stack gap="2">
              <Text>{t.deleteQuestion(initial.title)}</Text>
              <Row wrap>
                <Button
                  variant="danger"
                  onPress={async () => {
                    setError(null);
                    try {
                      await onDelete();
                    } catch (e) {
                      setError(reason(e));
                      throw e;
                    }
                  }}
                >
                  {t.deleteConfirm}
                </Button>
                <Button variant="ghost" onPress={() => setDeleting(false)}>
                  {t.keep}
                </Button>
              </Row>
            </Stack>
          ) : (
            <Button variant="ghost" onPress={() => setDeleting(true)}>
              {t.delete}
            </Button>
          )}
        </Swap>
      )}
    </Stack>
  );
}

/**
 * Encima de la caja, los botones que llevará el mensaje (como la cita): «Editar» y «×». Con ellos
 * no hay nota de voz, y lo dice.
 */
export function ButtonsBar({
  title,
  buttons,
  onEdit,
  onRemove,
}: {
  title: string | null;
  buttons: string[];
  onEdit: () => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const side = theme.size['target.min'];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.size['space.2'],
        paddingHorizontal: theme.size['space.3'],
        paddingTop: theme.size['space.2'],
        borderTopWidth: 1,
        borderTopColor: theme.color['border.default'],
        backgroundColor: theme.color['surface.raised'],
      }}
    >
      <View
        accessible
        style={{
          flex: 1,
          borderLeftWidth: 4,
          borderLeftColor: theme.color['accent.default'],
          paddingLeft: theme.size['space.2'],
        }}
      >
        <Text variant="caption" weight="medium" numberOfLines={1}>
          {title ? t.barTitle(title) : t.buttons}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {buttons.join(' · ')}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {t.noVoice}
        </Text>
      </View>
      <Button variant="ghost" onPress={onEdit}>
        {t.edit}
      </Button>
      <Button
        variant="ghost"
        aria-label={t.removeAll}
        onPress={onRemove}
        style={{
          width: side,
          height: side,
          minHeight: side,
          borderRadius: side / 2,
          paddingHorizontal: 0,
        }}
      >
        <Icon icon={close} />
      </Button>
    </View>
  );
}

/** Un mensaje con botones que WhatsApp no aceptaría; nulo si sale. */
export const buttonsProblem = (buttons: string[]) => (repeated(buttons) ? t.repeated : null);
