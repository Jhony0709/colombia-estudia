import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Badge,
  Button,
  EmptyState,
  List,
  ListItem,
  Message,
  Segmented,
  Stack,
  Text,
  useTheme,
} from '@fluxus-ui/native';
import { Screen } from '@fluxus-ui/native/screen';
import { copy } from '../copy';
import { ago } from '../messages/time';
import { BrandCount, BrandHeader, LIST_EDGES } from '../ui/brand';
import { listSubmissions, type SubmissionRow, type SubmissionStatus } from './api';

const t = copy.submissions;
const VIEWS: SubmissionStatus[] = ['SUBMITTED', 'RETURNED', 'APPROVED'];

function SubmissionItem({ row, onOpen }: { row: SubmissionRow; onOpen: () => void }) {
  const when = ago(row.submittedAt);
  const context = `${row.lessonTitle} · ${row.cohortCode}`;
  return (
    <ListItem
      title={row.studentName}
      description={context}
      accessibilityLabel={t.rowLabel(row.studentName, context, when, row.hasFile)}
      trailing={
        <Stack gap="1" align="flex-end">
          <Text variant="caption" tone="muted">
            {when}
          </Text>
          {row.hasFile && <Badge look="dot">{t.withFile}</Badge>}
        </Stack>
      }
      onPress={onOpen}
    />
  );
}

/** Las entregas de todas las cohortes (reference/03-ui/movil.md, M1b). */
export function SubmissionsInbox() {
  const theme = useTheme();
  const router = useRouter();
  const [view, setView] = useState<SubmissionStatus>('SUBMITTED');
  const [rows, setRows] = useState<SubmissionRow[] | null>(null);
  const [waiting, setWaiting] = useState<number | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const shown = useRef(view);
  useEffect(() => {
    shown.current = view;
  }, [view]);

  // Una respuesta de la pestaña anterior que llega tarde no pisa la actual.
  const load = useCallback(
    (which: SubmissionStatus = view) =>
      listSubmissions(which).then(
        (next) => {
          if (which === 'SUBMITTED') setWaiting(next.length);
          if (shown.current !== which) return;
          setRows(next);
          setFailed(false);
        },
        () => {
          if (shown.current === which) setFailed(true);
        }
      ),
    [view]
  );
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return (
    <Screen padded={false} edges={LIST_EDGES}>
      <List
        data={rows ?? []}
        loading={rows === null && !failed ? 3 : false}
        keyExtractor={(row) => row.id}
        renderItem={(row) => (
          <SubmissionItem
            row={row}
            onOpen={() => router.push(`/entregas/${row.cohortId}/${row.id}`)}
          />
        )}
        onRefresh={() => load()}
        header={
          <>
            <BrandHeader title={t.title}>
              {waiting !== undefined && <BrandCount value={waiting} label={t.waitingLabel} />}
            </BrandHeader>
            <Stack gap="3" style={{ padding: theme.size['layout.gutter'] }}>
              <Segmented
                label={t.title}
                items={VIEWS.map((key) => ({
                  key,
                  label: t.views[key],
                  count: key === 'SUBMITTED' ? waiting : undefined,
                }))}
                value={view}
                onChange={(key) => {
                  const next = key as SubmissionStatus;
                  shown.current = next;
                  setView(next);
                  setRows(null);
                  return load(next);
                }}
              />
              {failed && (
                <>
                  <Message tone="danger">{copy.loadFailed}</Message>
                  <Button variant="secondary" onPress={() => load()}>
                    {copy.retry}
                  </Button>
                </>
              )}
            </Stack>
          </>
        }
        empty={
          failed ? null : (
            <EmptyState title={t.empty[view]}>
              {view === 'SUBMITTED' ? t.emptyHint : undefined}
            </EmptyState>
          )
        }
      />
    </Screen>
  );
}
