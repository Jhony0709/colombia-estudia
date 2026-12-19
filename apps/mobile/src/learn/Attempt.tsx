import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  Message,
  Progress,
  RadioGroup,
  Row,
  Skeleton,
  Stack,
  Swap,
  Text,
  TextArea,
  useTheme,
} from '@fluxus-ui/native';
import { Screen } from '@fluxus-ui/native/screen';
import { copy } from '../copy';
import { follow } from '../links';
import { Celebration } from '../ui/brandMotion';
import { plainText } from './Activity';
import {
  getAttempt,
  isAnswered,
  startAttempt,
  submitAttempt,
  type Answer,
  type AttemptView,
  type Question,
} from './examApi';
import { useAutosave, type SaveState } from './useAutosave';

const t = copy.learn.exam;

/** Las opciones de una pregunta; verdadero/falso sin opciones toma las dos de siempre (como la web). */
function optionsOf(q: Question) {
  if (q.type === 'true_false' && q.options.length === 0) {
    return [
      { code: 'true', label: t.true },
      { code: 'false', label: t.false },
    ];
  }
  return q.options.map((o) => ({ code: o.code, label: plainText(o.textHtml || o.text) }));
}

/** Lo que se contesta: una opción, varias o un texto. */
function QuestionInput({
  q,
  value,
  onChange,
}: {
  q: Question;
  value: Answer;
  onChange: (value: Answer, debounce?: boolean) => void;
}) {
  if (q.type === 'short_text') {
    return (
      <TextArea
        label={t.answerLabel}
        value={typeof value === 'string' ? value : ''}
        onChangeText={(text: string) => onChange(text === '' ? null : text, true)}
        maxLength={4000}
        rows={4}
      />
    );
  }
  const options = optionsOf(q);
  if (q.type === 'multiple_choice') {
    const chosen = Array.isArray(value) ? value : [];
    return (
      <Stack gap="2" accessibilityLabel={t.answerLabel}>
        {options.map((o) => (
          <Checkbox
            key={o.code}
            label={o.label}
            checked={chosen.includes(o.code)}
            onChange={(on) => {
              const next = on ? [...chosen, o.code] : chosen.filter((c) => c !== o.code);
              onChange(next.length > 0 ? next : null);
            }}
          />
        ))}
      </Stack>
    );
  }
  return (
    <RadioGroup
      label={t.answerLabel}
      options={options.map((o) => ({ value: o.code, label: o.label }))}
      value={typeof value === 'string' ? value : null}
      onChange={(code) => onChange(code)}
    />
  );
}

/** El reloj, con la hora del servidor: los milisegundos que quedan; nulo sin límite. */
function useCountdown(deadlineAt: string | null, serverNow: string | null) {
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    if (!deadlineAt) return;
    const offset = serverNow ? new Date(serverNow).getTime() - Date.now() : 0;
    const end = new Date(deadlineAt).getTime();
    const tick = () => setMs(Math.max(0, end - (Date.now() + offset)));
    const first = setTimeout(tick, 0);
    const every = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [deadlineAt, serverNow]);
  return deadlineAt ? ms : null;
}

const SAVE_TEXT: Record<SaveState, string> = {
  idle: t.save.idle,
  saving: t.save.saving,
  saved: t.save.saved,
  offline: t.save.offline,
  error: t.save.error,
};

/** Los números de las preguntas: tocar uno lleva a ella; lleno, ya respondida. */
function QuestionIndex({
  total,
  current,
  answered,
  onPick,
}: {
  total: number;
  current: number;
  answered: (index: number) => boolean;
  onPick: (index: number) => void;
}) {
  const theme = useTheme();
  const side = theme.size['target.min'];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={t.indexLabel}
      contentContainerStyle={{ gap: theme.size['space.2'] }}
    >
      {Array.from({ length: total }, (_, i) => {
        const done = answered(i);
        const here = i === current;
        return (
          <Pressable
            key={i}
            role="button"
            aria-label={t.indexItem(i + 1, done)}
            aria-selected={here}
            onPress={() => onPick(i)}
            style={{
              width: side,
              height: side,
              borderRadius: side / 2,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: here ? 2 : 1,
              borderColor: here ? theme.color['accent.default'] : theme.color['border.default'],
              backgroundColor: done ? theme.color['accent.subtle'] : theme.color['surface.raised'],
            }}
          >
            <Text weight={here ? 'bold' : 'regular'}>{String(i + 1)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** El intento en curso: una pregunta por vista, el reloj arriba y entregar al final. */
function Player({ attempt, onClosed }: { attempt: AttemptView; onClosed: () => unknown }) {
  const router = useRouter();
  const theme = useTheme();
  const questions = attempt.questions;
  const [answers, setAnswers] = useState<Record<string, Answer>>(() =>
    Object.fromEntries(questions.map((q) => [q.code, (q.answer ?? null) as Answer]))
  );
  const [index, setIndex] = useState(() => {
    const first = questions.findIndex((q) => !isAnswered(q.answer));
    return first === -1 ? 0 : first;
  });
  const [confirm, setConfirm] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const expire = useCallback(() => {
    AccessibilityInfo.announceForAccessibility(t.expiredAnnounce);
    void onClosed();
  }, [onClosed]);
  const save = useAutosave(attempt.id, expire);
  const ms = useCountdown(attempt.timed ? attempt.deadlineAt : null, attempt.serverNow);
  const announced = useRef(new Set<number>());

  // A los 5 y al último minuto, el lector lo dice; en cero, el servidor lo cierra al pedirlo.
  useEffect(() => {
    if (ms === null) return;
    const minutes = Math.ceil(ms / 60_000);
    for (const mark of [5, 1]) {
      if (minutes === mark && !announced.current.has(mark)) {
        announced.current.add(mark);
        AccessibilityInfo.announceForAccessibility(t.milestone(mark));
      }
    }
  }, [ms]);

  // En cero, el servidor lo cierra al pedirlo; si su reloj va un poco atrás, se vuelve a pedir.
  const timeUp = ms === 0;
  useEffect(() => {
    if (!timeUp) return;
    expire();
    const again = setInterval(expire, 5000);
    return () => clearInterval(again);
  }, [timeUp, expire]);

  const q = questions[index]!;
  const answeredCount = questions.filter((x) => isAnswered(answers[x.code])).length;
  const unanswered = questions
    .map((x, i) => (isAnswered(answers[x.code]) ? null : i + 1))
    .filter((n): n is number => n !== null);
  const last = index === questions.length - 1;

  const change = (value: Answer, debounce = false) => {
    setAnswers((all) => ({ ...all, [q.code]: value }));
    save.set(q.code, value, debounce);
  };

  const submit = async () => {
    setSubmitError(null);
    if (!(await save.flush())) {
      setSubmitError(t.submitPendingError);
      throw new Error('pending');
    }
    try {
      await submitAttempt(attempt.id);
    } catch (error) {
      setSubmitError(t.submitError);
      throw error;
    }
    save.close();
    AccessibilityInfo.announceForAccessibility(t.submitted);
    await onClosed();
  };

  const clock =
    ms === null
      ? null
      : `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, '0')}`;
  const lowTime = ms !== null && ms < 5 * 60_000;

  return (
    <Screen
      scroll
      footer={
        <Row style={{ gap: theme.size['space.2'] }}>
          <Button
            variant="ghost"
            disabled={index === 0}
            onPress={() => setIndex((i) => Math.max(0, i - 1))}
            style={{ flex: 1 }}
          >
            {t.previous}
          </Button>
          {last ? (
            <Button variant="primary" onPress={() => setConfirm(true)} style={{ flex: 2 }}>
              {t.reviewAndSubmit}
            </Button>
          ) : (
            <Button
              variant="primary"
              onPress={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
              style={{ flex: 2 }}
            >
              {t.next}
            </Button>
          )}
        </Row>
      }
    >
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Button
          variant="ghost"
          accessibilityHint={t.exitHint}
          onPress={async () => {
            await save.flush();
            router.back();
          }}
        >
          {t.exit}
        </Button>
        {clock && (
          <Badge
            tone={lowTime ? 'danger' : 'neutral'}
            accessible
            accessibilityLabel={t.timer(
              Math.floor(ms! / 60_000),
              Math.floor((ms! % 60_000) / 1000)
            )}
          >
            {clock}
          </Badge>
        )}
      </Row>
      <Stack gap="2">
        <Text variant="caption" tone="muted">
          {t.attemptNumber(attempt.number)}
        </Text>
        <Text variant="title">{attempt.title}</Text>
        <Progress
          value={answeredCount}
          max={questions.length}
          label={t.progress(answeredCount, questions.length)}
        />
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="caption" tone="muted">
            {t.progress(answeredCount, questions.length)}
          </Text>
          <Text
            variant="caption"
            tone={save.state === 'error' || save.state === 'offline' ? 'default' : 'muted'}
          >
            {SAVE_TEXT[save.state]}
          </Text>
        </Row>
      </Stack>
      {questions.length > 1 && (
        <QuestionIndex
          total={questions.length}
          current={index}
          answered={(i) => isAnswered(answers[questions[i]!.code])}
          onPick={setIndex}
        />
      )}
      <Swap id={`q:${q.code}`}>
        <Card>
          <Stack gap="3">
            <Text variant="caption" tone="muted">
              {`${t.questionOf(index + 1, questions.length)} · ${t.points(q.points)}`}
            </Text>
            <Text variant="title">{plainText(q.textHtml || q.text)}</Text>
            <QuestionInput q={q} value={answers[q.code] ?? null} onChange={change} />
          </Stack>
        </Card>
      </Swap>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t.confirmTitle}
        confirm={t.confirmSubmit}
        cancel={t.confirmBack}
        onConfirm={submit}
      >
        <Stack gap="2">
          <Text>
            {unanswered.length === 0
              ? t.confirmAllAnswered
              : t.confirmUnanswered(unanswered.length, unanswered.join(', '))}
          </Text>
          <Text tone="muted">{t.confirmFinal}</Text>
          {submitError && <Message tone="danger">{submitError}</Message>}
        </Stack>
      </ConfirmDialog>
    </Screen>
  );
}

/** Lo contestado, como texto: la opción, las opciones o lo escrito. */
function answerText(q: Question): string {
  const options = optionsOf(q);
  const label = (code: unknown) => options.find((o) => o.code === code)?.label ?? String(code);
  if (!isAnswered(q.answer)) return t.noAnswer;
  if (Array.isArray(q.answer)) return q.answer.map(label).join(', ');
  return q.type === 'short_text' ? String(q.answer) : label(q.answer);
}

/** El intento cerrado: el resultado como lo deja ver la política, y qué sigue. */
function Result({ attempt, fresh }: { attempt: AttemptView; fresh: boolean }) {
  const router = useRouter();
  const [retryFailed, setRetryFailed] = useState(false);
  const r = t.result;
  const c = t.closing;
  const emptyExpired = attempt.status === 'EXPIRED' && !attempt.score;
  const title = emptyExpired
    ? r.expired
    : attempt.outcome === 'PASSED'
      ? r.passedTitle
      : attempt.outcome === 'PASSED_OTHER'
        ? r.passedOtherTitle
        : attempt.outcome === 'RETRY'
          ? r.retryTitle
          : attempt.outcome === 'BLOCKED'
            ? r.blockedTitle
            : r.submitted;
  const body = emptyExpired
    ? r.expiredBody
    : attempt.outcome === 'RETRY'
      ? c.retryBody
      : attempt.outcome === 'BLOCKED'
        ? c.blockedBody
        : attempt.outcome === 'PENDING'
          ? c.pendingBody
          : (attempt.closingText ?? c.body);

  const retry = async () => {
    setRetryFailed(false);
    try {
      const { attemptId } = await startAttempt(attempt.assignmentId);
      router.replace(`/examen/intento/${attemptId}`);
    } catch {
      setRetryFailed(true);
    }
  };

  return (
    <Screen scroll>
      <Button
        variant="ghost"
        style={{ alignSelf: 'flex-start' }}
        onPress={() => router.replace(`/examen/${attempt.assignmentId}`)}
      >
        {t.back}
      </Button>
      <Stack gap="1">
        <Text variant="caption" tone="muted">
          {t.attemptNumber(attempt.number)}
        </Text>
        <Text variant="heading">{attempt.title}</Text>
      </Stack>
      {fresh && attempt.outcome === 'PASSED' ? (
        <Celebration title={title} body={body} />
      ) : (
        <Stack gap="2">
          <Text variant="title">{title}</Text>
          <Text>{body}</Text>
        </Stack>
      )}
      {attempt.review === 'NONE' ? (
        !emptyExpired && <Text tone="muted">{r.hidden}</Text>
      ) : attempt.score ? (
        <Card>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Text variant="title">
              {t.score(attempt.score.value, attempt.score.max, attempt.score.percent)}
            </Text>
            <Badge tone={attempt.score.passed ? 'success' : 'warning'}>
              {attempt.score.passed ? r.passed : r.notPassed}
            </Badge>
          </Row>
        </Card>
      ) : null}
      <Stack gap="2">
        {attempt.next &&
          (attempt.outcome === 'PASSED' ||
            attempt.outcome === 'PASSED_OTHER' ||
            attempt.outcome === 'PENDING') && (
            <Button variant="primary" onPress={() => follow(attempt.next!.href)}>
              {attempt.next.title ? c.nextTitle(attempt.next.title) : c.next}
            </Button>
          )}
        {attempt.outcome === 'RETRY' && (
          <>
            {!attempt.preview && (
              <Text tone="muted">
                {attempt.attemptsLeft === 1 ? c.lastAttempt : c.attemptsLeft(attempt.attemptsLeft)}
              </Text>
            )}
            {attempt.activeAttemptId ? (
              <Button
                variant="primary"
                onPress={() => router.replace(`/examen/intento/${attempt.activeAttemptId}`)}
              >
                {c.continueAttempt}
              </Button>
            ) : (
              <Button variant="primary" onPress={retry}>
                {c.retry}
              </Button>
            )}
            {retryFailed && <Message tone="danger">{t.startError}</Message>}
          </>
        )}
        {attempt.outcome === 'BLOCKED' && (
          <Button
            variant="primary"
            onPress={() => router.replace(`/examen/${attempt.assignmentId}`)}
          >
            {c.anotherChance}
          </Button>
        )}
        <Button variant="ghost" onPress={() => router.replace('/aprender')}>
          {c.toRoute}
        </Button>
      </Stack>
      {attempt.review === 'FULL' && (
        <Stack gap="3">
          <Text variant="title">{t.reviewTitle}</Text>
          {attempt.questions.map((q, i) => (
            <Card key={q.code}>
              <Stack gap="2">
                <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text variant="caption" tone="muted">
                    {t.questionOf(i + 1, attempt.questions.length)}
                  </Text>
                  {q.correct !== null && (
                    <Badge tone={q.correct ? 'success' : 'danger'}>
                      {q.correct ? t.correct : t.incorrect}
                    </Badge>
                  )}
                </Row>
                <Text weight="medium">{plainText(q.textHtml || q.text)}</Text>
                <Text>{`${t.answerLabel}: ${answerText(q)}`}</Text>
                {q.pointsAwarded !== null && (
                  <Text variant="caption" tone="muted">
                    {t.awarded(q.pointsAwarded)}
                  </Text>
                )}
                {(q.feedbackHtml || q.feedback) && (
                  <Text tone="muted">{plainText(q.feedbackHtml || q.feedback || '')}</Text>
                )}
              </Stack>
            </Card>
          ))}
        </Stack>
      )}
    </Screen>
  );
}

/** Un intento (18/12), como `/aprender/examen/[id]/intento/[id]` de la web: en curso o cerrado. */
export function Attempt({ id }: { id: string }) {
  const [attempt, setAttempt] = useState<AttemptView | null>(null);
  const [failed, setFailed] = useState(false);
  const [fresh, setFresh] = useState(false);
  const router = useRouter();

  const load = useCallback(
    () =>
      getAttempt(id).then(
        (next) => {
          setAttempt(next);
          setFailed(false);
        },
        () => setFailed(true)
      ),
    [id]
  );
  useFocusEffect(
    useCallback(() => {
      // Un intento en curso no se recarga al volver: lo que hay en pantalla es lo último.
      if (!attempt) void load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load])
  );

  const closed = useCallback(async () => {
    setFresh(true);
    await load();
  }, [load]);

  if (!attempt) {
    return (
      <Screen>
        <Button variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => router.back()}>
          {t.back}
        </Button>
        {failed ? (
          <>
            <Message tone="danger">{copy.loadFailed}</Message>
            <Button variant="secondary" onPress={load}>
              {copy.retry}
            </Button>
          </>
        ) : (
          <View>
            <Skeleton height={28} />
            <Skeleton height={240} />
          </View>
        )}
      </Screen>
    );
  }
  if (attempt.status === 'IN_PROGRESS') {
    return <Player attempt={attempt} onClosed={closed} />;
  }
  return <Result attempt={attempt} fresh={fresh} />;
}
