import { useCallback, useRef, useState } from 'react';
import { Image } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Badge,
  Button,
  EmptyState,
  Message,
  Select,
  Skeleton,
  Stack,
  Swap,
  Text,
  Tile,
  useTheme,
} from '@fluxus-ui/native';
import { Steps, StepsStage, type Step as RouteStep } from '@fluxus-ui/native/icon';
import { copy } from '../copy';
import { setUnread, useUnread } from '../notifications/unread';
import { PushCard } from '../push/PushCard';
import { useSession } from '../SessionProvider';
import { Bell, BrandHeader, BrandProgress, BrandScreen } from '../ui/brand';
import {
  getOffer,
  getOutline,
  listEnrollments,
  pathOf,
  unreadNotifications,
  type BachilleratoOffer,
  type CohortOutline,
  type MyEnrollment,
  type RouteItem,
  type RouteModule,
} from './api';
import { Bachillerato } from './Bachillerato';
import { longDate, money } from './format';
import { gateText } from './gates';
import { UnlockNext } from './UnlockNext';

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
    : null;
  return [what, why].filter(Boolean).join('. ');
}

/** El estado del paso, como lo dice el servidor; «actual» lo marca `resume`. */
const stateOf = (item: RouteItem): RouteStep['state'] =>
  item.status === 'COMPLETED' ? 'done' : !item.enabled ? 'locked' : 'todo';

function useOpen() {
  const router = useRouter();
  return (item: RouteItem): void => router.push(pathOf(item));
}

/** La portada del componente (19/12), como en la web: decorativa y apagada si está bloqueado. */
function Cover({ uri, locked }: { uri: string; locked: boolean }) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <Image
      testID="stage-cover"
      source={{ uri }}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityIgnoresInvertColors
      resizeMode="cover"
      onError={() => setFailed(true)}
      style={{
        width: '100%',
        aspectRatio: 2,
        borderRadius: theme.size['radius.card'],
        backgroundColor: theme.color['surface.sunken'],
        opacity: locked ? 0.45 : 1,
      }}
    />
  );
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
      {module.coverUrl && <Cover uri={module.coverUrl} locked={why !== null} />}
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
  const { cohort, resume } = outline;
  // El componente bloqueado que sigue (18/12): se pide desde aquí, como en la web.
  const locked =
    outline.upcoming?.unavailableReason === 'LOCKED'
      ? (outline.modules.find((m) => m.id === outline.upcoming?.moduleId) ?? null)
      : null;
  // El programa y el avance van en la cabecera de marca (30/11).
  return (
    <Stack gap="4">
      {cohort?.programFree && <Badge tone="success">{t.free}</Badge>}
      {resume?.enabled && (
        <Tile
          size="lg"
          title={t.resume(resume.title)}
          description={itemDescription(resume) || undefined}
          action={t.resumeAction}
          onPress={() => open(resume)}
        />
      )}
      {!resume && outline.enrollmentId && locked && (
        <UnlockNext enrollmentId={outline.enrollmentId} module={locked} />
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

/** Mi ruta, el inicio del estudiante (reference/03-ui/movil.md, M2). */
export function Route() {
  const [enrollments, setEnrollments] = useState<MyEnrollment[]>([]);
  // La matrícula elegida no es estado: cambiarla no debe volver a disparar la carga del foco.
  const picked = useRef<string | null>(null);
  const [outline, setOutline] = useState<CohortOutline | null>(null);
  const [offer, setOffer] = useState<BachilleratoOffer | null>(null);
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
    getOffer().then(setOffer, () => undefined);
  }, []);
  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load])
  );

  const router = useRouter();
  const unread = useUnread();
  const { state } = useSession();
  const name = state.kind === 'in' ? state.me.person.givenName : null;
  const cohort = outline && !outline.gate ? outline.cohort : null;

  return (
    <BrandScreen
      help
      onRefresh={() => load()}
      header={
        <BrandHeader
          motionKey="ruta"
          eyebrow={cohort?.programName}
          title={name ? t.hello(name) : t.title}
          subtitle={cohort?.name}
          trailing={
            <Bell unread={unread} onPress={() => router.push('/aprender/notificaciones')} />
          }
        >
          {cohort && outline && (
            <BrandProgress
              value={outline.progress.completed}
              max={outline.progress.total}
              text={t.progress(outline.progress.completed, outline.progress.total)}
              label={t.progressLabel(cohort.programName)}
            />
          )}
        </BrandHeader>
      }
    >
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
      {offer && <Bachillerato offer={offer} onChanged={() => getOffer().then(setOffer)} />}
      <PushCard body={copy.push.student} />
    </BrandScreen>
  );
}
