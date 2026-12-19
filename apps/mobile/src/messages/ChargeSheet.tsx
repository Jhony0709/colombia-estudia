import { useState } from 'react';
import { Button, Card, Row, Select, Stack, Text } from '@fluxus-ui/native';
import { copy } from '../copy';
import { longDate, money } from '../learn/format';
import type { ChatCharge, ChatQuickCharge } from './api';

const t = copy.chat.charge;

type Send = (delivery: 'chat' | 'email', components?: number) => Promise<unknown>;

/** Por qué no se puede usar un botón, debajo de los dos. */
function Limits({ canChat, hasEmail }: { canChat: boolean; hasEmail: boolean }) {
  return (
    <>
      {!canChat && (
        <Text variant="caption" tone="muted">
          {t.noWindow}
        </Text>
      )}
      {!hasEmail && (
        <Text variant="caption" tone="muted">
          {t.noEmail}
        </Text>
      )}
    </>
  );
}

function Buttons({
  canChat,
  hasEmail,
  onSend,
}: {
  canChat: boolean;
  hasEmail: boolean;
  onSend: (delivery: 'chat' | 'email') => Promise<unknown>;
}) {
  return (
    <Row wrap>
      <Button variant="primary" disabled={!canChat} onPress={() => onSend('chat')}>
        {t.toChat}
      </Button>
      <Button variant="secondary" disabled={!hasEmail} onPress={() => onSend('email')}>
        {t.byEmail}
      </Button>
    </Row>
  );
}

/**
 * Cobrar desde el chat (18/12), como «Link de pago» y «Cobro rápido» de `/mensajes`: la próxima
 * cuota o, sin ninguna pendiente, los componentes siguientes en un solo link.
 */
export function ChargeSheet({
  charge,
  quick,
  canChat,
  onSend,
}: {
  charge: ChatCharge | null;
  quick: ChatQuickCharge | null;
  canChat: boolean;
  onSend: Send;
}) {
  const [count, setCount] = useState(1);
  if (charge) {
    return (
      <Card>
        <Stack gap="3">
          <Text weight="medium">{t.title}</Text>
          <Text>{t.next(charge.position, money(charge.amount), longDate(charge.dueOn))}</Text>
          <Text variant="caption" tone="muted">
            {t.hint}
          </Text>
          <Buttons canChat={canChat} hasEmail={charge.hasEmail} onSend={(d) => onSend(d)} />
          <Limits canChat={canChat} hasEmail={charge.hasEmail} />
        </Stack>
      </Card>
    );
  }
  if (!quick || quick.stages.length === 0) return null;
  const chosen = quick.stages.slice(0, count);
  const total = chosen.reduce((sum, stage) => sum + stage.amount, 0);
  return (
    <Card>
      <Stack gap="3">
        <Text weight="medium">{t.quickTitle}</Text>
        <Text variant="caption" tone="muted">
          {t.quickHint}
        </Text>
        {quick.stages.length > 1 && (
          <Select
            label={t.quickCount}
            value={String(count)}
            options={quick.stages.map((_stage, i) => ({
              value: String(i + 1),
              label: t.quickOption(i + 1),
            }))}
            onChange={(value) => setCount(Number(value))}
          />
        )}
        <Text accessibilityLiveRegion="polite">
          {t.quickTotal(money(total), chosen.map((stage) => `«${stage.name}»`).join(', '))}
        </Text>
        <Buttons canChat={canChat} hasEmail={quick.hasEmail} onSend={(d) => onSend(d, count)} />
        <Limits canChat={canChat} hasEmail={quick.hasEmail} />
      </Stack>
    </Card>
  );
}
