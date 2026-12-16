import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Message,
  Row,
  Skeleton,
  Stack,
  Swap,
  Text,
  useTheme,
} from '@fluxus-ui/native';
import { ApiError } from '../api';
import { copy } from '../copy';
import { longDate } from '../learn/format';
import { BrandHeader, BrandScreen } from '../ui/brand';
import {
  contact,
  listInactive,
  type FollowUpChannel,
  type FollowUpList,
  type InactiveStudent,
} from './api';

const t = copy.followUp;

const BUCKETS = [
  { key: 'recent', from: 3, to: 6, tone: 'info' },
  { key: 'week', from: 7, to: 13, tone: 'warning' },
  { key: 'long', from: 14, to: Infinity, tone: 'danger' },
] as const;

function Student({
  row,
  tone,
  mail,
  whatsapp,
  onContact,
}: {
  row: InactiveStudent;
  tone: (typeof BUCKETS)[number]['tone'];
  mail: boolean;
  whatsapp: boolean;
  onContact: (row: InactiveStudent, channel: FollowUpChannel) => Promise<void>;
}) {
  const ready = { email: mail && row.hasEmail, whatsapp: whatsapp && row.hasWhatsapp };
  return (
    <Card>
      <Stack gap="2">
        <Text weight="medium">{row.name}</Text>
        {row.programs.map((program) => (
          <Text key={program.cohortCode} variant="caption" tone="muted">
            {`${program.programName} · ${program.cohortCode}`}
          </Text>
        ))}
        <Row wrap gap="2">
          <Badge tone={tone}>{t.days(row.days)}</Badge>
          {row.isMinor && <Badge tone="neutral">{t.minor}</Badge>}
        </Row>
        <Text variant="caption" tone="muted">
          {row.lastActivityAt ? t.lastActivity(longDate(row.lastActivityAt)) : t.never}
        </Text>
        {row.lastContact && (
          <Text variant="caption" tone="muted">
            {t.contacted(t.channel[row.lastContact.channel], longDate(row.lastContact.at))}
          </Text>
        )}
        <Row wrap gap="2">
          {(['email', 'whatsapp'] as const).map((channel) => (
            <Button
              key={channel}
              variant="secondary"
              disabled={!ready[channel]}
              aria-label={t.label(t.channel[channel], row.name)}
              onPress={() => onContact(row, channel)}
            >
              {t.action[channel]}
            </Button>
          ))}
        </Row>
        {!ready.email && (
          <Text variant="caption" tone="muted">
            {mail ? t.noEmail : t.mailOff}
          </Text>
        )}
        {!ready.whatsapp && (
          <Text variant="caption" tone="muted">
            {whatsapp ? t.noWhatsapp : t.templateOff}
          </Text>
        )}
      </Stack>
    </Card>
  );
}

/** Seguimiento (15/12, como `/seguimiento` de la web): quien lleva 3 días o más sin estudiar. */
export function FollowUp() {
  const theme = useTheme();
  const [list, setList] = useState<FollowUpList | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const load = useCallback(
    () =>
      listInactive().then(
        (next) => {
          setList(next);
          setFailed(false);
        },
        () => setFailed(true)
      ),
    []
  );
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const onContact = async (row: InactiveStudent, channel: FollowUpChannel) => {
    setNotice(null);
    try {
      await contact(row.enrollmentId, channel);
    } catch (error) {
      // CONFLICT trae el motivo: ya se le escribió hoy, o no tiene correo o celular.
      const conflict = error instanceof ApiError && error.status === 409;
      setNotice({ tone: 'danger', text: conflict ? error.message : copy.actionFailed });
      throw error;
    }
    setNotice({ tone: 'success', text: t.sent(row.name, t.channel[channel]) });
    await load();
  };

  return (
    <BrandScreen header={<BrandHeader title={t.title} subtitle={t.description} />} onRefresh={load}>
      {notice && <Message tone={notice.tone}>{notice.text}</Message>}
      {failed && (
        <>
          <Message tone="danger">{copy.loadFailed}</Message>
          <Button variant="secondary" onPress={load}>
            {copy.retry}
          </Button>
        </>
      )}
      <Swap id={list === null ? 'loading' : list.rows.length === 0 ? 'empty' : 'rows'}>
        {list === null ? (
          <Stack>
            <Skeleton height={180} />
            <Skeleton height={180} />
          </Stack>
        ) : list.rows.length === 0 ? (
          <EmptyState title={t.empty}>{t.emptyHint}</EmptyState>
        ) : (
          <View style={{ gap: theme.size['space.5'] }}>
            {BUCKETS.map((bucket) => {
              const rows = list.rows.filter((r) => r.days >= bucket.from && r.days <= bucket.to);
              if (rows.length === 0) return null;
              return (
                <View key={bucket.key} style={{ gap: theme.size['space.3'] }}>
                  <Text variant="title" role="heading">
                    {`${t.bucket[bucket.key]} · ${t.count(rows.length)}`}
                  </Text>
                  {rows.map((row) => (
                    <Student
                      key={row.personId}
                      row={row}
                      tone={bucket.tone}
                      mail={list.mail}
                      whatsapp={list.whatsapp}
                      onContact={onContact}
                    />
                  ))}
                </View>
              );
            })}
            {list.total > list.rows.length && (
              <Text variant="caption" tone="muted">
                {t.more(list.rows.length)}
              </Text>
            )}
          </View>
        )}
      </Swap>
    </BrandScreen>
  );
}
