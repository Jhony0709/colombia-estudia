import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Linking, View } from 'react-native';
import {
  AudioQuality,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { send, trash } from '@fluxus-ui/icons';
import { Button, Message, Text, useTheme } from '@fluxus-ui/native';
import { Icon } from '@fluxus-ui/native/icon';
import { copy } from '../copy';
import { ChatBar } from './Composer';

const t = copy.chat.voice;
/** Como en la web (`features/messaging/voice-note.ts`). */
export const VOICE_MAX_MS = 180_000;

/** AAC mono en MP4: WhatsApp lo acepta como audio y pesa ~1,4 MB en 3 minutos. */
export const VOICE_PRESET: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 44_100,
  numberOfChannels: 1,
  bitRate: 64_000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: { mimeType: 'audio/mp4', bitsPerSecond: 64_000 },
};

const clock = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Grabar una nota de voz (18/12): graba al abrirse, como en WhatsApp; descartar o enviar. */
export function VoiceBar({
  onSend,
  onClose,
}: {
  onSend: (uri: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const side = theme.size['target.min'];
  const round = {
    width: side,
    height: side,
    minHeight: side,
    borderRadius: side / 2,
    paddingHorizontal: 0,
  };
  const recorder = useAudioRecorder(VOICE_PRESET);
  const status = useAudioRecorderState(recorder, 250);
  const [denied, setDenied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    void (async () => {
      try {
        const permission = await requestRecordingPermissionsAsync();
        if (!permission.granted) {
          if (live.current) setDenied(true);
          return;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        if (!live.current) return;
        recorder.record();
        setReady(true);
        AccessibilityInfo.announceForAccessibility(t.recording);
      } catch {
        if (live.current) setFailed(true);
      }
    })();
    return () => {
      live.current = false;
      if (recorder.isRecording) void recorder.stop().catch(() => undefined);
      // Al salir, el audio vuelve al altavoz (en iOS, grabar lo pasa al auricular).
      void setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    };
    // Graba una vez al abrirse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A los 3 minutos se detiene; queda lista para enviar o descartar.
  const atLimit = status.durationMillis >= VOICE_MAX_MS;
  useEffect(() => {
    if (atLimit && recorder.isRecording) {
      void recorder.stop().catch(() => undefined);
      AccessibilityInfo.announceForAccessibility(t.limit);
    }
  }, [atLimit, recorder]);

  const finish = async () => {
    if (recorder.isRecording) await recorder.stop();
    const uri = recorder.uri;
    if (uri) onSend(uri);
    else setFailed(true);
  };

  return (
    <View>
      {denied && (
        <Message tone="danger" style={{ marginHorizontal: theme.size['space.3'] }}>
          {t.denied}
        </Message>
      )}
      {failed && (
        <Message tone="danger" style={{ marginHorizontal: theme.size['space.3'] }}>
          {t.failed}
        </Message>
      )}
      {atLimit && (
        <Text variant="caption" tone="muted">
          {t.limit}
        </Text>
      )}
      <ChatBar>
        <Button variant="ghost" aria-label={t.discard} onPress={onClose} style={round}>
          <Icon icon={trash} size="lg" />
        </Button>
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.size['space.2'],
            minHeight: side,
          }}
        >
          {status.isRecording && (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: theme.color['state.danger.solid'],
              }}
            />
          )}
          <Text accessibilityLabel={t.elapsed(clock(status.durationMillis))}>
            {clock(status.durationMillis)}
          </Text>
          {status.isRecording && (
            <Text variant="caption" tone="muted">
              {t.recording}
            </Text>
          )}
          {denied && (
            <Button variant="ghost" onPress={() => void Linking.openSettings()}>
              {t.settings}
            </Button>
          )}
        </View>
        <Button
          variant="primary"
          aria-label={t.send}
          disabled={!ready || denied}
          onPress={() => void finish().catch(() => setFailed(true))}
          style={round}
        >
          <Icon icon={send} />
        </Button>
      </ChatBar>
    </View>
  );
}
