import { View } from 'react-native';
import { close } from '@fluxus-ui/icons';
import { Button, Stack, Text, TextField, useTheme } from '@fluxus-ui/native';
import { Icon } from '@fluxus-ui/native/icon';
import { copy } from '../copy';
import { QuoteBlock } from './Composer';

const t = copy.chat.buttons;
/** Lo que deja WhatsApp (features/messaging/channels.ts de la web). */
export const MAX_BUTTONS = 3;
export const MAX_TITLE = 20;

const clean = (buttons: string[]) => buttons.map((b) => b.trim()).filter(Boolean);

/** Lo que falta o sobra para enviarlo; nulo si está listo. */
export function buttonsProblem(text: string, buttons: string[]): string | null {
  const titles = clean(buttons);
  if (new Set(titles.map((b) => b.toLowerCase())).size < titles.length) return t.repeated;
  if (text.trim() === '') return t.needText;
  if (titles.length === 0) return t.needButton;
  return null;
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

/**
 * «Mensaje con botones» (19/12), en la hoja de «+»: el mensaje, hasta 3 botones y cómo le llega
 * por WhatsApp. La persona toca uno y su elección llega al chat como su respuesta.
 */
export function ButtonsMessage({
  text,
  onText,
  buttons,
  onButtons,
  quote,
  onSend,
  onBack,
}: {
  text: string;
  onText: (text: string) => void;
  buttons: string[];
  onButtons: (buttons: string[]) => void;
  quote: { author: string; body: string } | null;
  onSend: () => void;
  onBack: () => void;
}) {
  const theme = useTheme();
  const problem = buttonsProblem(text, buttons);
  const repeated = problem === t.repeated;
  const titles = clean(buttons);
  return (
    <Stack gap="4">
      <Text tone="muted">{t.intro}</Text>
      <TextField
        label={t.text}
        placeholder={t.textExample}
        value={text}
        onChangeText={onText}
        rows={2}
        maxLength={1024}
      />
      <Stack gap="2">
        <Text variant="caption" weight="medium">
          {t.options}
        </Text>
        {buttons.map((title, i) => (
          <View
            key={i}
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.size['space.2'] }}
          >
            <TextField
              style={{ flex: 1 }}
              label={t.label(i + 1)}
              labelHidden
              placeholder={t.examples[i]}
              value={title}
              maxLength={MAX_TITLE}
              onChangeText={(next) => onButtons(buttons.map((b, j) => (j === i ? next : b)))}
              trailing={
                <Text variant="caption" tone="muted" aria-hidden>
                  {`${title.length}/${MAX_TITLE}`}
                </Text>
              }
            />
            {buttons.length > 1 && (
              <Button
                variant="ghost"
                aria-label={t.remove(i + 1)}
                onPress={() => onButtons(buttons.filter((_, j) => j !== i))}
                style={{ paddingHorizontal: theme.size['space.2'] }}
              >
                <Icon icon={close} />
              </Button>
            )}
          </View>
        ))}
        {buttons.length < MAX_BUTTONS && (
          <Button
            variant="ghost"
            onPress={() => onButtons([...buttons, ''])}
            style={{ alignSelf: 'flex-start' }}
          >
            {t.another}
          </Button>
        )}
        {repeated && (
          <Text
            variant="caption"
            accessibilityLiveRegion="polite"
            style={{ color: theme.color['state.danger.text'] }}
          >
            {t.repeated}
          </Text>
        )}
      </Stack>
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
              borderRadius: theme.size['radius.card'],
              borderBottomStartRadius: theme.size['radius.1'],
              borderWidth: 1,
              borderColor: theme.color['border.default'],
              backgroundColor: theme.color['surface.raised'],
              paddingBottom: titles.length > 0 ? 0 : theme.size['space.3'],
            }}
          >
            {quote && <QuoteBlock author={quote.author} body={quote.body} />}
            <Text tone={text.trim() ? 'default' : 'muted'}>{text.trim() || t.textExample}</Text>
            {titles.length > 0 && <ReplyButtons titles={titles} />}
          </View>
        </View>
      </Stack>
      <Stack gap="2">
        <Button variant="primary" disabled={problem !== null} onPress={onSend}>
          {t.send}
        </Button>
        {problem && !repeated && (
          <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
            {problem}
          </Text>
        )}
        <Button variant="ghost" onPress={onBack}>
          {t.back}
        </Button>
      </Stack>
    </Stack>
  );
}
