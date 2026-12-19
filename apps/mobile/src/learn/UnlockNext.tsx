import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Message, Stack, Swap, Text } from '@fluxus-ui/native';
import { copy } from '../copy';
import { requestUnlock, unlockRequestedAt, type RouteModule } from './api';
import { longDate, money } from './format';

const t = copy.learn.unlock;

/**
 * El componente bloqueado que sigue (18/12), como en el inicio de la web: si lo abre una cuota,
 * lo dice y lleva a Pagos; si no, «Pedir que lo habiliten» deja la solicitud para un tutor.
 */
export function UnlockNext({
  enrollmentId,
  module,
}: {
  enrollmentId: string;
  module: RouteModule;
}) {
  const router = useRouter();
  const [requestedAt, setRequestedAt] = useState<string | null>(null);
  const [fresh, setFresh] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (module.installment) return;
    let live = true;
    unlockRequestedAt(enrollmentId, module.id).then(
      (at) => live && setRequestedAt(at),
      () => undefined
    );
    return () => {
      live = false;
    };
  }, [enrollmentId, module.id, module.installment]);

  if (module.installment) {
    return (
      <Card>
        <Stack gap="3">
          <Text variant="title">{t.title(module.name)}</Text>
          <Text>
            {t.installment(module.installment.position, money(module.installment.amount))}
          </Text>
          <Button variant="secondary" onPress={() => router.push('/aprender/pagos')}>
            {t.seePayments}
          </Button>
        </Stack>
      </Card>
    );
  }

  return (
    <Card>
      <Stack gap="3">
        <Text variant="title">{t.title(module.name)}</Text>
        <Swap id={requestedAt ? 'done' : 'ask'}>
          {requestedAt ? (
            <Message tone="success">
              {fresh ? t.done(module.name) : t.requestedOn(longDate(requestedAt))}
            </Message>
          ) : (
            <Stack gap="3">
              <Text tone="muted">{t.body}</Text>
              <Button
                variant="primary"
                onPress={async () => {
                  setFailed(false);
                  try {
                    setRequestedAt(await requestUnlock(enrollmentId, module.id));
                    setFresh(true);
                    AccessibilityInfo.announceForAccessibility(t.done(module.name));
                  } catch {
                    setFailed(true);
                  }
                }}
              >
                {t.cta}
              </Button>
              {failed && <Message tone="danger">{t.error}</Message>}
            </Stack>
          )}
        </Swap>
      </Stack>
    </Card>
  );
}
