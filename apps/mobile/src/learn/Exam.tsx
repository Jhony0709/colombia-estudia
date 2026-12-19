import { useCallback, useState } from 'react';
import { Linking } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Badge,
  Button,
  EmptyState,
  ListItem,
  Message,
  Section,
  Skeleton,
  Stack,
  Swap,
  Text,
} from '@fluxus-ui/native';
import { Screen } from '@fluxus-ui/native/screen';
import { ApiError } from '../api';
import { copy } from '../copy';
import { useSession } from '../SessionProvider';
import { getExam, requestAnotherChance, startAttempt, type ExamView } from './examApi';
import { longDate } from './format';
import { lessonGateText } from './gates';

const t = copy.learn.exam;

/** `wa.me` con el mensaje, como `whatsappUrl` de la web; nulo sin un número válido. */
export function whatsappUrl(phone: string | null, message: string): string | null {
  const digits = phone?.replace(/\D/g, '') ?? '';
  return digits.length >= 10 ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}

/** Usó todos los intentos sin aprobar (5/11): pedir otra oportunidad y escribir por WhatsApp. */
function AnotherChance({ exam, name }: { exam: ExamView; name: string }) {
  const a = exam.assessment!;
  const [done, setDone] = useState<{ id: string; at: string; fresh: boolean } | null>(
    exam.attemptRequest ? { ...exam.attemptRequest, fresh: false } : null
  );
  const [failed, setFailed] = useState(false);
  const wa = done ? whatsappUrl(exam.phone, t.anotherChance.message(name, a.title, done.id)) : null;
  return (
    <Stack gap="3">
      <Message tone="warning">{t.anotherChance.body}</Message>
      <Swap id={done ? 'done' : 'ask'}>
        {done ? (
          <Stack gap="3">
            <Message tone="success">
              {done.fresh
                ? t.anotherChance.requested
                : t.anotherChance.requestedOn(longDate(done.at))}
            </Message>
            {wa && (
              <Button variant="primary" onPress={() => Linking.openURL(wa)}>
                {t.anotherChance.whatsapp}
              </Button>
            )}
          </Stack>
        ) : (
          <Stack gap="2">
            <Button
              variant="primary"
              onPress={async () => {
                setFailed(false);
                try {
                  const r = await requestAnotherChance(a.assignmentId);
                  setDone({ id: r.requestId, at: r.requestedAt, fresh: true });
                } catch {
                  setFailed(true);
                }
              }}
            >
              {t.anotherChance.ask}
            </Button>
            {failed && <Message tone="danger">{t.anotherChance.error}</Message>}
          </Stack>
        )}
      </Swap>
    </Stack>
  );
}

/** La pantalla previa de un examen (18/12), como `/aprender/examen/[id]` de la web. */
export function Exam({ id }: { id: string }) {
  const router = useRouter();
  const { state } = useSession();
  const name = state.kind === 'in' ? state.me.person.givenName : '';
  const [exam, setExam] = useState<ExamView | null>(null);
  const [failed, setFailed] = useState(false);
  const [startFailed, setStartFailed] = useState<string | null>(null);

  const load = useCallback(
    () =>
      getExam(id).then(
        (next) => {
          setExam(next);
          setFailed(false);
        },
        () => setFailed(true)
      ),
    [id]
  );
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const a = exam?.assessment ?? null;
  const gate = exam?.gate ? lessonGateText(exam.gate) : null;
  const left = a ? Math.max(0, a.attemptsAllowed - a.attemptsUsed) : 0;
  const timeText = !a
    ? ''
    : a.timerExempt
      ? t.timeExempt
      : a.timeLimitMinutes
        ? t.timeValue(a.timeLimitMinutes)
        : t.timeUnlimited;

  const start = async () => {
    setStartFailed(null);
    try {
      const { attemptId } = await startAttempt(id);
      router.push(`/examen/intento/${attemptId}`);
    } catch (error) {
      setStartFailed(
        error instanceof ApiError && error.status === 409 ? error.message : t.startError
      );
      void load();
    }
  };

  const action = !a ? null : exam?.active ? (
    <Button variant="primary" onPress={() => router.push(`/examen/intento/${exam.active!.id}`)}>
      {t.continue}
    </Button>
  ) : exam?.cannotStart === null ? (
    <Button variant="primary" onPress={start}>
      {t.start}
    </Button>
  ) : null;

  return (
    <Screen scroll footer={action}>
      <Button variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => router.back()}>
        {t.back}
      </Button>
      {failed && !exam && (
        <>
          <Message tone="danger">{copy.loadFailed}</Message>
          <Button variant="secondary" onPress={load}>
            {copy.retry}
          </Button>
        </>
      )}
      {!exam && !failed && (
        <Stack>
          <Skeleton height={28} />
          <Skeleton height={180} />
        </Stack>
      )}
      {gate && <EmptyState title={gate.title}>{gate.body}</EmptyState>}
      {a && exam && (
        <Stack gap="4">
          <Stack gap="1">
            <Text variant="caption" tone="muted">
              {`${t.kind[a.kind]} · ${a.moduleName}`}
            </Text>
            <Text variant="heading">{a.title}</Text>
            {a.subjectName && <Text tone="muted">{t.countsFor(a.subjectName)}</Text>}
          </Stack>
          {exam.active && <Message tone="info">{t.inProgress}</Message>}
          {exam.blocked ? (
            <AnotherChance exam={exam} name={name} />
          ) : (
            exam.cannotStart &&
            exam.cannotStart !== 'IN_PROGRESS' && (
              <Message tone="warning">{t.cannotStart[exam.cannotStart]}</Message>
            )
          )}
          {startFailed && <Message tone="danger">{startFailed}</Message>}
          <Section title={t.whatToExpect}>
            <ListItem
              title={t.questions}
              description={t.questionsValue(a.questionCount, a.totalPoints)}
            />
            <ListItem title={t.time} description={timeText} />
            <ListItem
              title={t.attempts}
              description={a.preview ? t.attemptsPreview : t.attemptsValue(left, a.attemptsAllowed)}
            />
            {a.passPercent !== null && (
              <ListItem title={t.pass} description={t.passValue(a.passPercent)} />
            )}
            {a.dueAt && <ListItem title={t.dueAt} description={longDate(a.dueAt)} />}
            <ListItem title={t.review} description={t.reviewPolicy[a.reviewPolicy]} />
          </Section>
          <Stack gap="2">
            {a.timeLimitMinutes && !a.timerExempt ? (
              <Text variant="caption" tone="muted">
                {t.noPause}
              </Text>
            ) : null}
            <Text variant="caption" tone="muted">
              {t.autosave}
            </Text>
          </Stack>
          {exam.attempts.length > 0 && (
            <Section title={t.historyTitle}>
              {exam.attempts.map((attempt) => (
                <ListItem
                  key={attempt.id}
                  title={t.attemptNumber(attempt.number)}
                  description={
                    attempt.score
                      ? t.score(attempt.score.value, attempt.score.max, attempt.score.percent)
                      : t.status[attempt.status]
                  }
                  trailing={
                    attempt.score ? (
                      <Badge tone={attempt.score.passed ? 'success' : 'warning'}>
                        {attempt.score.passed ? t.result.passed : t.result.notPassed}
                      </Badge>
                    ) : undefined
                  }
                  onPress={() => router.push(`/examen/intento/${attempt.id}`)}
                />
              ))}
            </Section>
          )}
        </Stack>
      )}
    </Screen>
  );
}
