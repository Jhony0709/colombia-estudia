import { useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { close, mic, plus, send } from '@fluxus-ui/icons';
import { Button, Text, textStyle, useTheme } from '@fluxus-ui/native';
import { Icon } from '@fluxus-ui/native/icon';
import { copy } from '../copy';
import type { QuickReplies } from './api';

const t = copy.chat;
const MAX_LINES = 6;

/** La franja de abajo del chat, siempre a la vista y sobre el teclado. */
export function ChatBar({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const s = theme.size;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: s['space.2'],
        paddingHorizontal: s['space.3'],
        paddingVertical: s['space.2'],
        borderTopWidth: 1,
        borderTopColor: theme.color['border.default'],
        backgroundColor: theme.color['surface.raised'],
      }}
    >
      {children}
    </View>
  );
}

/** Lo citado, con una raya de color a la izquierda, como en WhatsApp (22/11 en la web). */
export function QuoteBlock({
  author,
  body,
  lines = 2,
}: {
  author: string;
  body: string;
  lines?: number;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        borderLeftWidth: 4,
        borderLeftColor: theme.color['accent.default'],
        backgroundColor: theme.color['surface.sunken'],
        borderRadius: theme.size['radius.control'],
        paddingHorizontal: theme.size['space.2'],
        paddingVertical: theme.size['space.1'],
      }}
    >
      <Text variant="caption" weight="medium" numberOfLines={1}>
        {author}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={lines}>
        {body}
      </Text>
    </View>
  );
}

/** Los botones de respuesta de un mensaje (22/11), como fichas bajo el texto. */
export function ReplyButtons({ titles }: { titles: string[] }) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={t.buttons.legend}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.size['space.2'] }}
    >
      {titles.map((title) => (
        <View
          key={title}
          style={{
            borderWidth: 1,
            borderColor: theme.color['border.default'],
            borderRadius: theme.size['radius.control'],
            paddingHorizontal: theme.size['space.3'],
            paddingVertical: theme.size['space.1'],
            backgroundColor: theme.color['surface.raised'],
          }}
        >
          <Text variant="caption" tone="accent">
            {title}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Lo que WhatsApp no aceptaría de los botones (19/12): dos con el mismo título. */
export function buttonsProblem(value: string[] | null): string | null {
  const titles = (value ?? []).map((b) => b.trim().toLowerCase()).filter(Boolean);
  return new Set(titles).size < titles.length ? t.buttons.repeated : null;
}

/** Hasta 3 botones de 20 caracteres para el próximo mensaje (22/11, como en la web). */
export function ButtonsEditor({
  value,
  onChange,
}: {
  value: string[];
  onChange: (next: string[] | null) => void;
}) {
  const theme = useTheme();
  const problem = buttonsProblem(value);
  return (
    <View
      style={{
        gap: theme.size['space.2'],
        paddingHorizontal: theme.size['space.3'],
        paddingTop: theme.size['space.2'],
        borderTopWidth: 1,
        borderTopColor: theme.color['border.default'],
        backgroundColor: theme.color['surface.raised'],
      }}
    >
      <Text variant="caption" tone="muted">
        {t.buttons.legend}
      </Text>
      {value.map((title, i) => (
        <View
          key={i}
          style={{ flexDirection: 'row', alignItems: 'center', gap: theme.size['space.2'] }}
        >
          <TextInput
            // El botón nuevo se escribe enseguida.
            autoFocus={i === value.length - 1 && title === ''}
            aria-label={t.buttons.label(i + 1)}
            placeholder={t.buttons.label(i + 1)}
            placeholderTextColor={theme.color['text.muted']}
            value={title}
            maxLength={20}
            onChangeText={(text) => onChange(value.map((b, j) => (j === i ? text : b)))}
            style={[
              textStyle(theme),
              {
                flex: 1,
                minHeight: theme.size['target.min'],
                paddingHorizontal: theme.size['space.3'],
                borderRadius: theme.size['radius.control'],
                borderWidth: 1,
                borderColor: theme.color['border.default'],
                backgroundColor: theme.color['input.bg'],
              },
            ]}
          />
          <Text variant="caption" tone="muted" aria-hidden>
            {`${title.length}/20`}
          </Text>
          <Button
            variant="ghost"
            aria-label={t.buttons.remove(i + 1)}
            onPress={() => {
              const next = value.filter((_, j) => j !== i);
              onChange(next.length > 0 ? next : null);
            }}
            style={round(theme)}
          >
            <Icon icon={close} />
          </Button>
        </View>
      ))}
      {problem && (
        <Text
          variant="caption"
          accessibilityLiveRegion="polite"
          style={{ color: theme.color['state.danger.text'] }}
        >
          {problem}
        </Text>
      )}
      {value.length < 3 && (
        <Button variant="ghost" onPress={() => onChange([...value, ''])}>
          {t.buttons.another}
        </Button>
      )}
    </View>
  );
}

/** Encima de la franja: a qué se responde, con la «×» para quitarlo. */
export function QuoteBar({
  author,
  body,
  onCancel,
}: {
  author: string;
  body: string;
  onCancel: () => void;
}) {
  const theme = useTheme();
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
      <View style={{ flex: 1 }}>
        <QuoteBlock author={t.quote.replyingTo(author)} body={body} lines={1} />
      </View>
      <Button variant="ghost" aria-label={t.quote.cancel} onPress={onCancel} style={round(theme)}>
        <Icon icon={close} />
      </Button>
    </View>
  );
}

/** Un botón redondo con un icono, del tamaño de un dedo: el icono toma su color y se mueve al pulsarlo. */
function round(theme: ReturnType<typeof useTheme>) {
  const side = theme.size['target.min'];
  return {
    width: side,
    height: side,
    minHeight: side,
    borderRadius: side / 2,
    paddingHorizontal: 0,
  };
}

/** El «+» del chat: lo que no es escribir (cerrar, la web). */
export function MoreButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Button variant="ghost" aria-label={t.more} onPress={onPress} style={round(theme)}>
      <Icon icon={plus} size="lg" />
    </Button>
  );
}

interface Pick {
  key: string;
  shortcut: string;
  label: string;
  text: string;
}

/** Las del equipo primero; las sugeridas, con su tema como atajo (como en la web). */
export function picksOf(quick: QuickReplies | null): Pick[] {
  if (!quick) return [];
  return [
    ...quick.team.map((r) => ({
      key: `team:${r.id}`,
      shortcut: r.shortcut,
      label: r.title,
      text: r.body,
    })),
    ...quick.suggested.map((r) => ({
      key: `bot:${r.id}`,
      shortcut: r.id.replace(/_/g, '-'),
      label: t.quick.items[r.id] ?? r.id,
      text: r.text,
    })),
  ];
}

/** «/» al empezar abre la lista y lo que sigue la filtra (15/12, como `ReplyForm` de la web). */
export function matchesFor(value: string, picks: Pick[]): Pick[] {
  const query = /^\/([^\s/]*)$/.exec(value)?.[1]?.toLowerCase();
  if (query === undefined) return [];
  return picks.filter((p) => p.shortcut.startsWith(query) || p.label.toLowerCase().includes(query));
}

/**
 * Escribir y enviar, como en WhatsApp: el campo crece hasta seis líneas y enviar se apaga si está
 * vacío; con `onRecord`, el campo vacío muestra el micrófono en su lugar (18/12).
 */
export function Composer({
  value,
  onChange,
  onSend,
  onMore,
  onRecord,
  quick = null,
  blocked = false,
}: {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  onMore: () => void;
  onRecord?: () => void;
  quick?: QuickReplies | null;
  /** Hay algo que arreglar antes de enviar (botones repetidos). */
  blocked?: boolean;
}) {
  const theme = useTheme();
  const s = theme.size;
  const text = textStyle(theme);
  const line = text.lineHeight ?? s['target.min'] / 2;
  const empty = value.trim() === '';
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  // En iOS, con texto predictivo, poner el valor a '' no siempre vacía el campo nativo.
  const submit = () => {
    onSend();
    field.current?.clear();
  };
  const matches = matchesFor(value, picksOf(quick));
  return (
    <View>
      {matches.length > 0 && (
        <View
          accessibilityLabel={t.quick.label}
          style={{
            maxHeight: 240,
            borderTopWidth: 1,
            borderTopColor: theme.color['border.default'],
            backgroundColor: theme.color['surface.raised'],
          }}
        >
          {matches.slice(0, 6).map((pick) => (
            <Pressable
              key={pick.key}
              role="button"
              aria-label={t.quick.pick(pick.shortcut, pick.label)}
              onPress={() => onChange(pick.text)}
              style={({ pressed }) => ({
                minHeight: s['target.min'],
                justifyContent: 'center',
                paddingHorizontal: s['space.4'],
                paddingVertical: s['space.2'],
                backgroundColor: pressed ? theme.color['surface.sunken'] : undefined,
              })}
            >
              <Text weight="medium">{`/${pick.shortcut} · ${pick.label}`}</Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {pick.text}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <ChatBar>
        <MoreButton onPress={onMore} />
        <TextInput
          ref={field}
          aria-label={copy.reply}
          placeholder={t.placeholder}
          placeholderTextColor={theme.color['text.muted']}
          value={value}
          onChangeText={onChange}
          multiline
          textAlignVertical="center"
          style={[
            text,
            {
              flex: 1,
              minHeight: s['target.min'],
              maxHeight: MAX_LINES * line + 2 * s['space.2'],
              paddingHorizontal: s['space.4'],
              paddingVertical: s['space.2'],
              borderRadius: s['target.min'] / 2,
              borderWidth: 1,
              borderColor: theme.color['border.default'],
              backgroundColor: theme.color['input.bg'],
            },
          ]}
        />
        {empty && onRecord ? (
          <Button
            variant="primary"
            aria-label={t.voice.record}
            onPress={onRecord}
            style={round(theme)}
          >
            <Icon icon={mic} />
          </Button>
        ) : (
          <Button
            variant="primary"
            aria-label={copy.send}
            disabled={empty || blocked}
            onPress={submit}
            style={round(theme)}
          >
            <Icon icon={send} />
          </Button>
        )}
      </ChatBar>
    </View>
  );
}
