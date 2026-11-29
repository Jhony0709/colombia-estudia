import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BottomSheet,
  Button,
  Card,
  Disclosure,
  Message,
  Row,
  Skeleton,
  Stack,
  Text,
  TextArea,
  useToast,
} from '@fluxus-ui/native';
import { Screen } from '@fluxus-ui/native/screen';
import { ApiError } from '../api';
import { copy } from '../copy';
import { ago } from '../messages/time';
import { openBrowser } from '../ui/browser';
import { getSubmission, listSubmissions, reviewSubmission, type SubmissionDetail } from './api';

const t = copy.submissions;

/** Lo ya decidido: quién y cuándo, y el comentario si se devolvió. */
function Decided({ s }: { s: SubmissionDetail }) {
  if (s.status === 'APPROVED') {
    return (
      <Message tone="success">
        {s.reviewerName && s.reviewedAt
          ? t.approvedBy(s.reviewerName, ago(s.reviewedAt))
          : t.approvedOnSend}
      </Message>
    );
  }
  if (s.status === 'RETURNED') {
    return (
      <Message tone="warning">
        {`${s.reviewerName && s.reviewedAt ? t.returnedBy(s.reviewerName, ago(s.reviewedAt)) : t.views.RETURNED}${s.feedback ? `\n${s.feedback}` : ''}`}
      </Message>
    );
  }
  return null;
}

/** Una entrega: lo que se pidió, lo que se entregó y la decisión (reference/03-ui/movil.md, M1b). */
export function Review() {
  const { cohortId, id } = useLocalSearchParams<{ cohortId: string; id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { bottom } = useSafeAreaInsets();
  const [s, setS] = useState<SubmissionDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [returning, setReturning] = useState(false);
  const [feedback, setFeedback] = useState('');

  const load = useCallback(
    () =>
      getSubmission(cohortId, id).then(
        (next) => {
          setS(next);
          setFailed(false);
        },
        () => setFailed(true)
      ),
    [cohortId, id]
  );
  useEffect(() => {
    void load();
  }, [load]);

  // Después de decidir, la siguiente por revisar; si no queda, la bandeja.
  const next = async () => {
    const pending = await listSubmissions('SUBMITTED').catch(() => []);
    const following = pending.find((row) => row.id !== id);
    if (following) router.replace(`/entregas/${following.cohortId}/${following.id}`);
    else router.back();
  };

  const decide = async (decision: 'APPROVED' | 'RETURNED') => {
    setError(null);
    try {
      await reviewSubmission(
        cohortId,
        id,
        decision,
        decision === 'RETURNED' ? feedback.trim() : undefined
      );
    } catch (failure) {
      // CONFLICT: otra persona ya la decidió; se muestra como quedó.
      const conflict = failure instanceof ApiError && failure.status === 409;
      setError(conflict ? failure.message : copy.actionFailed);
      if (conflict) {
        setReturning(false);
        await load();
      }
      throw failure;
    }
    setReturning(false);
    setFeedback('');
    toast({ title: decision === 'APPROVED' ? t.approved : t.returned, tone: 'success' });
    await next();
  };

  if (failed) {
    return (
      <Screen scroll>
        <Message tone="danger">{copy.loadFailed}</Message>
        <Button variant="secondary" onPress={() => load()}>
          {copy.retry}
        </Button>
        <Button variant="ghost" onPress={() => router.back()}>
          {t.back}
        </Button>
      </Screen>
    );
  }
  if (!s) {
    return (
      <Screen scroll>
        <Skeleton height={72} />
        <Skeleton height={120} />
        <Skeleton height={120} />
      </Screen>
    );
  }

  const decision =
    s.status === 'SUBMITTED' ? (
      <Row>
        <Button variant="secondary" style={{ flex: 1 }} onPress={() => setReturning(true)}>
          {t.return}
        </Button>
        <Button variant="primary" feedback style={{ flex: 1 }} onPress={() => decide('APPROVED')}>
          {t.approve}
        </Button>
      </Row>
    ) : undefined;

  return (
    <Screen scroll onRefresh={load} footer={decision}>
      <Row>
        <Button variant="ghost" onPress={() => router.back()}>
          {t.back}
        </Button>
      </Row>
      <Stack gap="1">
        <Text variant="heading">{s.studentName}</Text>
        <Text>{`${s.lessonTitle} · ${s.cohortCode}`}</Text>
        <Text variant="caption" tone="muted">
          {t.sentAgo(s.moduleName, ago(s.submittedAt))}
        </Text>
      </Stack>
      <Decided s={s} />
      {s.activityInstructions && (
        <Disclosure title={t.instructions}>
          <Text>{s.activityInstructions}</Text>
        </Disclosure>
      )}
      {s.answers.map((a, i) => (
        <Card key={i}>
          <Stack gap="1">
            <Text variant="caption" tone="muted">{`${i + 1}. ${a.prompt}`}</Text>
            {a.answer ? <Text>{a.answer}</Text> : <Text tone="muted">{t.noAnswer}</Text>}
          </Stack>
        </Card>
      ))}
      {s.text && (
        <Card>
          <Text>{s.text}</Text>
        </Card>
      )}
      {s.file && (
        <Button variant="secondary" onPress={() => openBrowser(s.file!.url)}>
          {t.openFile(s.file.name)}
        </Button>
      )}
      {error && <Message tone="danger">{error}</Message>}
      <BottomSheet
        open={returning}
        onClose={() => setReturning(false)}
        title={t.returnTitle}
        inset={bottom}
      >
        <Stack>
          <TextArea
            label={t.feedbackLabel}
            hint={t.feedbackHint}
            value={feedback}
            onChangeText={setFeedback}
          />
          <Button
            variant="primary"
            disabled={feedback.trim() === ''}
            onPress={() => decide('RETURNED')}
          >
            {t.confirmReturn}
          </Button>
        </Stack>
      </BottomSheet>
    </Screen>
  );
}
