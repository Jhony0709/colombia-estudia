import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ListItem,
  Message,
  Progress,
  Row,
  Select,
  Skeleton,
  Stack,
  Swap,
  Text,
  Tile,
} from '@fluxus-ui/native';
import { Steps, StepsStage, type Step as RouteStep } from '@fluxus-ui/native/icon';
import { Screen } from '@fluxus-ui/native/screen';
import { copy } from '../copy';
import { setUnread } from '../notifications/unread';
import { PushCard } from '../push/PushCard';
import { openWeb } from '../ui/WebLink';
import {
  getOutline,
  listEnrollments,
  onWeb,
  unreadNotifications,
  webPathOf,
  type CohortOutline,
  type MyEnrollment,
  type RouteItem,
  type RouteModule,
} from './api';
import { longDate, money } from './format';
import { gateText } from './gates';

const t = copy.learn;

/** Por qué una etapa no está abierta; lo decide el servidor (`access`, `installment`). */
function accessText(module: RouteModule): string | null {
  const { access } = module;
  if (access.state === 'OPEN') return null;
  if (access.state === 'NOT_YET') return t.moduleAccess.NOT_YET(longDate(access.from));
  if (access.state === 'CLOSED') return t.moduleAccess.CLOSED(longDate(access.until));
  return module.installment
    ? t.moduleAccess.INSTALLMENT(module.installment.position, money(module.installment.amount))
    : t.moduleAccess.LOCKED;
}

function itemDescription(item: RouteItem): string {
  const what = [
    item.form ? t.form[item.form] : null,
    item.estimatedMinutes ? t.minutes(item.estimatedMinutes) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const why = !item.enabled
    ? item.blockedBy
      ? t.blockedBy(item.blockedBy)
      : item.unavailableReason === 'NOT_YET'
        ? t.notYet
        : item.unavailableReason === 'CLOSED'
          ? t.closed
          : t.lockedModule
    : onWeb(item)
      ? t.onWeb
      : null;
  return [what, why].filter(Boolean).join('. ');
}

/** El estado del paso, como lo dice el servidor; «actual» lo marca `resume`. */
const stateOf = (item: RouteItem): RouteStep['state'] =>
  item.status === 'COMPLETED' ? 'done' : !item.enabled ? 'locked' : 'todo';

function useOpen() {
  const router = useRouter();
  return (item: RouteItem): void | Promise<unknown> =>
    onWeb(item) ? openWeb(webPathOf(item)) : router.push(`/aprender/tema/${item.assignmentId}`);
}

/**
 * Una etapa con su línea de pasos (Fluxus `StepsStage` y `Steps`). Solo la actual llega abierta:
 * cada paso anima tres vistas y una ruta entera pasaría del presupuesto (Fluxus SPEC §15.15).
 */
function Stage({ module, current }: { module: RouteModule; current: string | null }) {
  const open = useOpen();
  const holdsCurrent = module.items.some((i) => i.assignmentId === current);
  const [shown, setShown] = useState(holdsCurrent);
  const why = accessText(module);
  const done = module.items.filter((i) => i.status === 'COMPLETED').length;
  return (
    <Stack gap="2">
      <StepsStage
        title={module.name}
        progress={module.items.length > 0 ? t.stageProgress(done, module.items.length) : undefined}
        locked={why !== null}
        lockedLabel={t.moduleLocked}
      >
        {module.items.length === 0 ? (
          <Text tone="muted">{t.moduleEmpty}</Text>
        ) : shown ? (
          <Steps
            label={module.name}
            current={current}
            items={module.items.map((item) => ({
              key: item.assignmentId,
              label: item.title,
              meta: itemDescription(item),
              state: stateOf(item),
            }))}
            stateLabels={t.stepStates}
            onPress={(key) => {
              const item = module.items.find((i) => i.assignmentId === key);
              if (item) void open(item);
            }}
          />
        ) : (
          <Button variant="ghost" onPress={() => setShown(true)}>
            {t.showSteps(module.items.length)}
          </Button>
        )}
      </StepsStage>
      {why && <Text tone="muted">{why}</Text>}
    </Stack>
  );
}

function Outline({ outline }: { outline: CohortOutline }) {
  const open = useOpen();
  if (outline.gate) {
    const { title, body } = gateText(outline.gate);
    return <EmptyState title={title}>{body}</EmptyState>;
  }
  const { cohort, progress, resume } = outline;
  return (
    <Stack gap="4">
      {cohort && (
        <Card>
          <Stack>
            <Row wrap justify="space-between">
              <Text variant="title">{cohort.programName}</Text>
              {cohort.programFree && <Badge tone="success">{t.free}</Badge>}
            </Row>
            <Text tone="muted">{cohort.name}</Text>
            <Progress
              value={progress.completed}
              max={Math.max(progress.total, 1)}
              label={t.progressLabel(cohort.programName)}
            />
            <Text variant="caption" tone="muted">
              {t.progress(progress.completed, progress.total)}
            </Text>
          </Stack>
        </Card>
      )}
      {resume?.enabled && (
        <Tile
          size="lg"
          title={t.resume(resume.title)}
          description={itemDescription(resume) || undefined}
          action={onWeb(resume) ? t.onWeb : t.resumeAction}
          onPress={() => open(resume)}
        />
      )}
      {outline.partnerFunded && <Message tone="info">{t.partnerFunded}</Message>}
      {outline.awaitingPlan && (
        <Message tone="info" title={t.noPlan}>
          {t.noPlanBody}
        </Message>
      )}
      {outline.modules.map((module) => (
        <Stage key={module.id} module={module} current={resume?.assignmentId ?? null} />
      ))}
    </Stack>
  );
}

// Avisos, Calendario y Mi cuenta están en las pestañas; las constancias, aquí.
function More() {
  const router = useRouter();
  return (
    <Stack gap="1">
      <Text variant="title">{t.more}</Text>
      <ListItem title={t.certificates} onPress={() => router.push('/aprender/certificados')} />
    </Stack>
  );
}

/** Mi ruta, el inicio del estudiante (reference/03-ui/movil.md, M2). */
export function Route() {
  const [enrollments, setEnrollments] = useState<MyEnrollment[]>([]);
  // La matrícula elegida no es estado: cambiarla no debe volver a disparar la carga del foco.
  const picked = useRef<string | null>(null);
  const [outline, setOutline] = useState<CohortOutline | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (enrollmentId: string | null = picked.current) => {
    try {
      const [list, next] = await Promise.all([listEnrollments(), getOutline(enrollmentId)]);
      setEnrollments(list);
      setOutline(next);
      setFailed(false);
    } catch (error) {
      setFailed(true);
      throw error;
    }
    // Lo que no sea el contenido no detiene la pantalla.
    unreadNotifications().then(setUnread, () => undefined);
  }, []);
  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load])
  );

  return (
    <Screen scroll onRefresh={() => load()}>
      <Text variant="heading">{t.title}</Text>
      {enrollments.length > 1 && (
        <Select
          label={t.program}
          value={outline?.enrollmentId ?? null}
          options={enrollments.map((e) => ({
            value: e.enrollmentId,
            label: e.cohort.programName,
            description: e.cohort.name,
          }))}
          onChange={(value) => {
            picked.current = value;
            return load(value);
          }}
        />
      )}
      {failed && (
        <>
          <Message tone="danger">{copy.loadFailed}</Message>
          <Button variant="secondary" onPress={() => load()}>
            {copy.retry}
          </Button>
        </>
      )}
      <Swap id={outline ? `outline:${outline.enrollmentId ?? 'none'}` : 'loading'}>
        {outline ? (
          <Outline outline={outline} />
        ) : (
          <Stack>
            <Skeleton height={160} />
            <Skeleton height={56} />
            <Skeleton height={56} />
          </Stack>
        )}
      </Swap>
      <PushCard body={copy.push.student} />
      <More />
    </Screen>
  );
}
