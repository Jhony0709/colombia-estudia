import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Badge,
  Button,
  EmptyState,
  List,
  ListItem,
  Message,
  Stack,
  Text,
  useTheme,
} from '@fluxus-ui/native';
import { Screen } from '@fluxus-ui/native/screen';
import { copy } from '../copy';
import { follow } from '../links';
import { BrandHeader, LIST_EDGES } from '../ui/brand';
import { listNotifications, markAllRead, markRead, type Notice } from './api';
import { setUnread } from './unread';

const t = copy.notifications;

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/** «Hoy», «Ayer» o la fecha, como NotificationList.tsx de la web (`groupByDay`). */
export function dayLabel(iso: string, now = new Date()): string {
  const created = new Date(iso);
  const key = dayKey(created);
  if (key === dayKey(now)) return t.today;
  if (key === dayKey(new Date(now.getTime() - 86_400_000))) return t.yesterday;
  return created.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
}

/** Notificaciones (reference/03-ui/movil.md, M2). */
export function Notifications() {
  const theme = useTheme();
  const router = useRouter();
  const [data, setData] = useState<{ items: Notice[]; unread: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [markFailed, setMarkFailed] = useState(false);

  const load = useCallback(
    () =>
      listNotifications().then(
        (next) => {
          setData(next);
          setUnread(next.unread);
          setFailed(false);
        },
        (error: unknown) => {
          setFailed(true);
          throw error;
        }
      ),
    []
  );
  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load])
  );

  /** Lo pulsado espera; si el servidor no marca, se dice y no se abre. */
  async function mark(action: () => Promise<unknown>) {
    setMarkFailed(false);
    try {
      await action();
    } catch (error) {
      setMarkFailed(true);
      throw error;
    }
    await load();
  }

  const open = async (item: Notice) => {
    if (item.readAt === null) await mark(() => markRead(item.id));
    if (item.href) await follow(item.href);
  };

  return (
    <Screen padded={false} edges={LIST_EDGES}>
      <List
        data={data?.items ?? []}
        loading={data === null && !failed ? 3 : false}
        keyExtractor={(item) => item.id}
        sections={(item) => dayLabel(item.createdAt)}
        onRefresh={load}
        renderItem={(item) => (
          <ListItem
            title={item.title}
            description={item.body}
            trailing={item.readAt === null ? <Badge tone="accent">{t.unreadTag}</Badge> : undefined}
            onPress={() => open(item)}
          />
        )}
        header={
          <>
            <BrandHeader title={t.title} onBack={() => router.back()} />
            <Stack gap="3" style={{ padding: theme.size['layout.gutter'] }}>
              {failed && (
                <>
                  <Message tone="danger">{copy.loadFailed}</Message>
                  <Button variant="secondary" onPress={load}>
                    {copy.retry}
                  </Button>
                </>
              )}
              {markFailed && <Message tone="danger">{t.markError}</Message>}
              {data && data.items.length > 0 && (
                <>
                  <Text tone="muted">
                    {data.unread > 0 ? t.unreadCount(data.unread) : t.allRead}
                  </Text>
                  {data.unread > 0 && (
                    <Button variant="secondary" onPress={() => mark(markAllRead)}>
                      {t.markAllRead}
                    </Button>
                  )}
                </>
              )}
            </Stack>
          </>
        }
        empty={failed ? null : <EmptyState title={t.emptyTitle}>{t.emptyHint}</EmptyState>}
      />
    </Screen>
  );
}
