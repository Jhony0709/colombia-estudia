import { useCallback, useState } from 'react';
import { Linking } from 'react-native';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Badge,
  Button,
  Card,
  Link,
  ListItem,
  Message,
  Row,
  Section,
  Segmented,
  Skeleton,
  Stack,
  Swap,
  Switch,
  Text,
} from '@fluxus-ui/native';
import { copy } from '../copy';
import { longDate } from '../learn/format';
import { usePrefs, type Appearance } from '../prefs';
import { PushCard } from '../push/PushCard';
import { recover } from '../session';
import { useSession } from '../SessionProvider';
import { BrandHeader, BrandScreen, PHOTOS } from '../ui/brand';
import { getProfile, type Profile as Loaded } from './profileApi';

const t = copy.profile;
const APPEARANCES: Appearance[] = ['system', 'light', 'dark'];
const STATUS_TONE = { ACTIVE: 'accent', COMPLETED: 'success', WITHDRAWN: 'neutral' } as const;

/** «573001112233» → «+57 300 111 2233»; lo demás, tal cual. */
export const phoneText = (phone: string) => {
  const co = phone.match(/^57(\d{3})(\d{3})(\d{4})$/);
  return co ? `+57 ${co[1]} ${co[2]} ${co[3]}` : phone;
};

function Programs({ data }: { data: Loaded }) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Section title={t.program}>
      {data.enrollments.map((e) => (
        <Card key={e.id}>
          <Stack gap="2">
            <Row wrap justify="space-between">
              <Text variant="title">{e.programName}</Text>
              <Badge tone={STATUS_TONE[e.status]}>{t.statuses[e.status]}</Badge>
            </Row>
            <Text tone="muted">{e.cohortName}</Text>
            <Text tone="muted">
              {e.accessUntil < today
                ? t.accessEnded(longDate(e.accessUntil))
                : t.accessUntil(longDate(e.accessUntil))}
            </Text>
          </Stack>
        </Card>
      ))}
      <ListItem
        title={copy.learn.certificates}
        onPress={() => router.push('/aprender/certificados')}
      />
      <ListItem title={copy.learn.documents} onPress={() => router.push('/aprender/documentos')} />
    </Section>
  );
}

function Data({ data }: { data: Loaded }) {
  const p = data.person;
  const { phone, email } = data.support;
  const rows: [string, string | null][] = [
    [
      t.document,
      p.documentType && p.documentLast4 ? t.documentValue(p.documentType, p.documentLast4) : null,
    ],
    [t.birthDate, p.birthDate ? longDate(p.birthDate) : null],
    [t.email, p.email],
    [t.phone, p.phone ? phoneText(p.phone) : null],
  ];
  const write = phone ? `https://wa.me/${phone}` : email ? `mailto:${email}` : null;
  return (
    <Section title={t.data}>
      {rows.map(([label, value]) => (
        <ListItem key={label} title={label} description={value ?? t.missing} />
      ))}
      {write && <Link onPress={() => Linking.openURL(write)}>{t.wrong}</Link>}
    </Section>
  );
}

function Settings() {
  const { prefs, set } = usePrefs();
  return (
    <Section title={t.settings}>
      <Stack gap="2">
        <Text weight="medium">{t.appearance}</Text>
        <Segmented
          label={t.appearance}
          items={APPEARANCES.map((key) => ({ key, label: t.appearances[key] }))}
          value={prefs.appearance}
          onChange={(key) => set({ appearance: key as Appearance })}
        />
      </Stack>
      <Switch
        label={t.transcripts}
        hint={t.transcriptsHint}
        checked={prefs.transcripts}
        onChange={(transcripts) => set({ transcripts })}
      />
      <PushCard always body={copy.push.student} />
    </Section>
  );
}

function Security({ email }: { email: string | null }) {
  const [sent, setSent] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null);
  if (!email) return null;
  return (
    <Section title={t.security}>
      {sent && <Message tone={sent.tone}>{sent.text}</Message>}
      <Button
        variant="secondary"
        onPress={() =>
          recover(email).then(
            () => setSent({ tone: 'info', text: t.passwordSent(email) }),
            (error: unknown) => {
              setSent({ tone: 'danger', text: copy.offline });
              throw error;
            }
          )
        }
      >
        {t.changePassword}
      </Button>
    </Section>
  );
}

/** El Perfil del estudiante (reference/03-ui/movil.md, «Marca y movimiento», 30/11). */
export function ProfileScreen() {
  const { state, signOut } = useSession();
  const me = state.kind === 'in' ? state.me : null;
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(
    () =>
      getProfile().then(
        (next) => {
          setData(next);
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

  const name = me ? `${me.person.givenName} ${me.person.familyName}` : '';
  return (
    <BrandScreen
      help
      onRefresh={load}
      header={
        <BrandHeader
          banner={PHOTOS.profile}
          title={name}
          subtitle={data ? t.student(data.person.code) : undefined}
        />
      }
    >
      {failed && (
        <>
          <Message tone="danger">{copy.loadFailed}</Message>
          <Button variant="secondary" onPress={load}>
            {copy.retry}
          </Button>
        </>
      )}
      <Swap id={data ? 'profile' : 'loading'}>
        {data ? (
          <Stack gap="4">
            <Programs data={data} />
            <Data data={data} />
          </Stack>
        ) : (
          <Stack>
            <Skeleton height={120} />
            <Skeleton height={180} />
          </Stack>
        )}
      </Swap>
      <Settings />
      <Security email={data?.person.email ?? null} />
      <Section title={copy.session}>
        <ListItem title={copy.signOut} onPress={signOut} />
      </Section>
      <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
        {t.version(Constants.expoConfig?.version ?? '')}
      </Text>
    </BrandScreen>
  );
}
