import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { Button, Card, Message, Stack, Text } from '@fluxus-ui/native';
import { copy } from '../copy';
import { enablePush, syncPush, type PushState } from './push';

const t = copy.push;

/**
 * El permiso de los avisos se pide aquí, en contexto y con un botón, no al abrir la app. Con
 * `always` (en Cuenta) dice también si están activos o apagados, y cómo encenderlos.
 */
export function PushCard({ body = t.body, always = false }: { body?: string; always?: boolean }) {
  const [state, setState] = useState<PushState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    // Sin proyecto de Expo o sin red no hay token: la bandeja sigue igual, sin avisos.
    const sync = () =>
      syncPush().then(
        (next) => live && setState(next),
        () => undefined
      );
    void sync();
    // Al volver de los ajustes del teléfono, se mira otra vez.
    const subscription = AppState.addEventListener('change', (now) => {
      if (now === 'active') void sync();
    });
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);

  if (state === 'on') {
    return always ? <Text tone="muted">{t.on}</Text> : null;
  }
  if (state === 'off') {
    if (!always) return null;
    return (
      <Card>
        <Stack gap="2">
          <Text weight="medium">{t.offTitle}</Text>
          <Text tone="muted">{t.offBody}</Text>
          <Button variant="secondary" onPress={() => Linking.openSettings()}>
            {t.openSettings}
          </Button>
        </Stack>
      </Card>
    );
  }
  if (state !== 'ask') return null;
  const enable = async () => {
    setFailed(false);
    try {
      setState(await enablePush());
    } catch (error) {
      setFailed(true);
      throw error;
    }
  };
  return (
    <Card>
      <Stack gap="2">
        <Text weight="medium">{t.title}</Text>
        <Text tone="muted">{body}</Text>
        <Button variant="primary" onPress={enable}>
          {t.enable}
        </Button>
        {failed && <Message tone="danger">{t.failed}</Message>}
      </Stack>
    </Card>
  );
}
