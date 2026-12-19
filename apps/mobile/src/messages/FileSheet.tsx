import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Message,
  Row,
  Skeleton,
  Stack,
  Swap,
  Text,
  TextField,
  useToast,
  type Tone,
} from '@fluxus-ui/native';
import { ApiError } from '../api';
import { copy } from '../copy';
import { longDate, money } from '../learn/format';
import { WebLink } from '../ui/WebLink';
import {
  createPersonFromChat,
  enrollFromChat,
  getChatFile,
  linkByEmail,
  previewEnrollment,
  type ChatFile,
  type Conversation,
  type EnrollmentPreview,
} from './api';

const t = copy.chat;

const ACCOUNT_TONE: Record<string, Tone> = {
  CURRENT: 'success',
  OVERDUE: 'danger',
  IN_AGREEMENT: 'warning',
  PARTNER_PAID: 'info',
  NO_PLAN: 'neutral',
};

/** El motivo del servidor si lo dice (409, 400); si no, el genérico. */
const reason = (error: unknown) =>
  error instanceof ApiError && error.status >= 400 && error.status < 500
    ? error.message
    : copy.actionFailed;

/** «Enlazar por correo» (14/12): el chat queda con la cuenta que tiene ese correo. */
function LinkByEmail({ id, onDone }: { id: string; onDone: () => unknown }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ready = /^\S+@\S+\.\S+$/.test(email.trim());
  return (
    <Stack gap="2">
      <TextField
        label={t.file.link.email}
        hint={t.file.link.hint}
        error={error ?? undefined}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <Button
        variant="secondary"
        disabled={!ready}
        onPress={async () => {
          setError(null);
          try {
            await linkByEmail(id, email.trim());
          } catch (e) {
            setError(reason(e));
            throw e;
          }
          toast({ title: t.file.link.done, tone: 'success' });
          await onDone();
        }}
      >
        {t.file.link.submit}
      </Button>
    </Stack>
  );
}

/** La persona enlazada: su ruta, su matrícula y su cartera, como la ficha de la web. */
function Person({ chat, data }: { chat: Conversation; data: ChatFile }) {
  const file = data.file;
  const enrollment = file?.enrollment ?? null;
  return (
    <Stack gap="3">
      <Text variant="title">{chat.personName}</Text>
      {file?.route && (
        <Text tone="muted">
          {t.file.route(file.route.lastApprovedGrade, file.route.startGrade, file.route.components)}
        </Text>
      )}
      <Stack gap="1">
        <Text variant="caption" tone="muted">
          {t.file.enrollment}
        </Text>
        {!file ? (
          <Text tone="muted">{t.file.fileFailed}</Text>
        ) : enrollment ? (
          <>
            <Row style={{ alignItems: 'center' }}>
              <Text weight="medium">{enrollment.cohortCode}</Text>
              <Badge tone={enrollment.status === 'ACTIVE' ? 'success' : 'neutral'} look="dot">
                {t.file.enrollmentStatus[enrollment.status]}
              </Badge>
            </Row>
            {enrollment.progress && (
              <Text tone="muted">
                {`${enrollment.progress.programName} · ${t.file.progress(enrollment.progress.percent)}`}
              </Text>
            )}
            {file.more > 0 && <Text tone="muted">{t.file.more(file.more)}</Text>}
          </>
        ) : (
          <Text tone="muted">{t.file.noEnrollment}</Text>
        )}
      </Stack>
      {file?.account && (
        <Stack gap="1">
          <Text variant="caption" tone="muted">
            {t.file.account}
          </Text>
          <Badge tone={ACCOUNT_TONE[file.account.status] ?? 'neutral'} look="dot">
            {t.file.accountStatus[file.account.status]}
          </Badge>
          {file.account.status !== 'NO_PLAN' && (
            <Text>
              {`${t.file.pending(money(file.account.pending))} · ${t.file.overdue(money(file.account.overdue))}`}
            </Text>
          )}
        </Stack>
      )}
      {chat.personCode && (
        <WebLink path={`/personas/${chat.personCode}`}>{t.file.openPerson}</WebLink>
      )}
    </Stack>
  );
}

/** Lo que diría la hoja de matrícula de la web: quién, y lo que lo impide. */
function PreviewLines({ preview }: { preview: EnrollmentPreview }) {
  const c = t.continue;
  if (!preview.person) return <Message tone="warning">{c.blockers.NOT_FOUND}</Message>;
  const lines = [
    preview.person.name,
    preview.person.hasBirthDate ? (preview.person.isMinor ? c.minor : c.adult) : null,
    preview.person.guardianName ? c.guardian(preview.person.guardianName) : null,
    preview.activeElsewhere.length > 0 ? c.elsewhere(preview.activeElsewhere.length) : null,
    preview.accessUntil ? c.accessUntil(longDate(preview.accessUntil)) : null,
  ].filter((line): line is string => Boolean(line));
  return (
    <Stack gap="2">
      {lines.map((line) => (
        <Text key={line}>{line}</Text>
      ))}
      {preview.warning && <Message tone="warning">{preview.warning}</Message>}
      {preview.blockers.map((b) => (
        <Message key={b} tone="danger">
          {c.blockers[b]}
        </Message>
      ))}
    </Stack>
  );
}

/** «Quiere seguir con su bachillerato» (17/12): comprobar y matricular desde su componente. */
function Continue({
  want,
  personCode,
  onDone,
}: {
  want: NonNullable<ChatFile['wantsToContinue']>;
  personCode: string | null;
  onDone: () => unknown;
}) {
  const c = t.continue;
  const toast = useToast();
  const [preview, setPreview] = useState<EnrollmentPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const handle = want.handle;
  const check = async () => {
    setError(null);
    try {
      setPreview(await previewEnrollment(want.cohort.id, handle!));
    } catch (e) {
      setError(reason(e));
      throw e;
    }
  };
  const enroll = async () => {
    setError(null);
    try {
      await enrollFromChat(
        want.cohort.id,
        handle!,
        want.module.isFirst ? null : want.module.position
      );
    } catch (e) {
      setError(reason(e));
      throw e;
    }
    toast({ title: c.enrolled, tone: 'success' });
    await onDone();
  };
  const fixable =
    preview?.blockers.some((b) => b === 'NO_BIRTH_DATE' || b === 'MINOR_WITHOUT_GUARDIAN') ?? false;
  return (
    <Card>
      <Stack gap="3">
        <Text variant="title">{c.title}</Text>
        <Text>
          {c.description(
            want.lastApprovedGrade,
            want.module.position,
            want.components,
            want.cohort.code
          )}
        </Text>
        {!handle ? (
          <Text tone="muted">{c.noHandle}</Text>
        ) : !want.cohort.open ? (
          <Text tone="muted">{c.closed}</Text>
        ) : (
          <Swap id={preview ? 'preview' : 'ask'}>
            {preview ? (
              <Stack gap="3">
                <PreviewLines preview={preview} />
                {preview.blockers.length === 0 && (
                  <Button variant="primary" onPress={enroll}>
                    {`${c.confirm} · ${c.enroll(want.module.position)}`}
                  </Button>
                )}
                {fixable && personCode && (
                  <WebLink path={`/personas/${personCode}`}>{c.fixOnWeb}</WebLink>
                )}
                <Button variant="ghost" onPress={() => setPreview(null)}>
                  {c.back}
                </Button>
              </Stack>
            ) : (
              <Button variant="primary" onPress={check}>
                {c.enroll(want.module.position)}
              </Button>
            )}
          </Swap>
        )}
        {error && <Message tone="danger">{error}</Message>}
        <Text variant="caption" tone="muted">
          {c.thenCharge}
        </Text>
      </Stack>
    </Card>
  );
}

/** Lo que la persona contó al bot y, si se inscribió, crearla con eso. */
function Intake({
  chat,
  canCreate,
  onDone,
}: {
  chat: Conversation;
  canCreate: boolean;
  onDone: () => unknown;
}) {
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const intake = chat.intake!;
  return (
    <Card>
      <Stack gap="3">
        <Text variant="title">{t.intake[intake.kind]}</Text>
        {!intake.complete && <Text tone="muted">{t.intake.incomplete}</Text>}
        {intake.fields.map((f) => (
          <Stack key={f.label} gap="1">
            <Text variant="caption" tone="muted">
              {f.label}
            </Text>
            <Text selectable>{f.value}</Text>
          </Stack>
        ))}
        {intake.consentAt && (
          <Text variant="caption" tone="muted">
            {t.intake.consent(longDate(intake.consentAt))}
          </Text>
        )}
        {intake.kind === 'ENROLL' && intake.complete && !chat.personCode && canCreate && (
          <Button
            variant="secondary"
            onPress={async () => {
              setError(null);
              try {
                await createPersonFromChat(chat.id);
              } catch (e) {
                setError(reason(e));
                throw e;
              }
              toast({ title: t.file.personCreated, tone: 'success' });
              await onDone();
            }}
          >
            {t.file.createPerson}
          </Button>
        )}
        {error && <Message tone="danger">{error}</Message>}
      </Stack>
    </Card>
  );
}

/**
 * La ficha del chat (19/12), como la columna de `/mensajes/[id]` en la web: la persona, si quiere
 * seguir con su bachillerato y lo que contó al bot. Al cambiar algo, se recargan la ficha y el chat.
 */
export function FileSheet({ chat, onChanged }: { chat: Conversation; onChanged: () => unknown }) {
  const [data, setData] = useState<ChatFile | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(
    () =>
      getChatFile(chat.id).then(
        (next) => {
          setData(next);
          setFailed(false);
        },
        () => setFailed(true)
      ),
    [chat.id]
  );
  useEffect(() => {
    void load();
  }, [load, chat.personId]);
  const changed = async () => {
    await onChanged();
    await load();
  };

  if (!data) {
    return failed ? (
      <Stack gap="2">
        <Message tone="danger">{t.file.loadFailed}</Message>
        <Button variant="secondary" onPress={load}>
          {copy.retry}
        </Button>
      </Stack>
    ) : (
      <Stack>
        <Skeleton height={24} />
        <Skeleton height={96} />
      </Stack>
    );
  }
  return (
    <Stack gap="4">
      <Card>
        {chat.personName ? (
          <Person chat={chat} data={data} />
        ) : (
          <Stack gap="3">
            <Text tone="muted">{t.file.unlinked}</Text>
            {data.can.createPerson && <LinkByEmail id={chat.id} onDone={changed} />}
          </Stack>
        )}
      </Card>
      {data.wantsToContinue && data.can.enroll && (
        <Continue
          want={data.wantsToContinue}
          personCode={chat.personCode ?? null}
          onDone={changed}
        />
      )}
      {chat.intake && <Intake chat={chat} canCreate={data.can.createPerson} onDone={changed} />}
    </Stack>
  );
}
