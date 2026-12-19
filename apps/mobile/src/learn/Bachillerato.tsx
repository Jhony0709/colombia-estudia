import { useState } from 'react';
import { Linking } from 'react-native';
import { lock } from '@fluxus-ui/icons';
import {
  Badge,
  Button,
  Disclosure,
  ListItem,
  Message,
  Section,
  Select,
  Stack,
  Text,
  Swap,
} from '@fluxus-ui/native';
import { Icon } from '@fluxus-ui/native/icon';
import { copy } from '../copy';
import { askTutor, saveGrade, type BachilleratoOffer } from './api';

const t = copy.learn.offer;
const GRADES = [5, 6, 7, 8, 9, 10] as const;

/** El último grado aprobado: con él, la ruta de componentes que le toca (`entryRouteOf`). */
function GradePicker({ initial, onSaved }: { initial: number | null; onSaved: () => unknown }) {
  const [grade, setGrade] = useState<string | null>(initial === null ? null : String(initial));
  const [failed, setFailed] = useState(false);
  return (
    <Stack gap="3">
      <Select
        label={t.gradeLabel}
        placeholder={t.gradePlaceholder}
        value={grade}
        options={GRADES.map((g) => ({ value: String(g), label: t.grades[g]! }))}
        onChange={(value) => setGrade(value)}
      />
      <Button
        variant="primary"
        disabled={grade === null}
        onPress={async () => {
          setFailed(false);
          try {
            await saveGrade(Number(grade));
            await onSaved();
          } catch {
            setFailed(true);
          }
        }}
      >
        {t.save}
      </Button>
      {failed && <Message tone="danger">{t.error}</Message>}
    </Stack>
  );
}

/** «Hablar con un tutor»: deja la solicitud y abre WhatsApp con el mensaje ya escrito. */
function TutorButton({ grade }: { grade: number }) {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <Stack gap="2">
      <Button
        variant="primary"
        onPress={async () => {
          setNotice(null);
          try {
            const { whatsapp } = await askTutor(grade);
            if (whatsapp) await Linking.openURL(whatsapp);
            setNotice({ ok: true, text: whatsapp ? t.sent : t.noWhatsapp });
          } catch {
            setNotice({ ok: false, text: t.error });
          }
        }}
      >
        {t.tutor}
      </Button>
      {notice ? (
        <Message tone={notice.ok ? 'success' : 'danger'}>{notice.text}</Message>
      ) : (
        <Text variant="caption" tone="muted">
          {t.tutorHint}
        </Text>
      )}
    </Stack>
  );
}

/**
 * «Tu bachillerato» (18/12), como en `/aprender` de la web: para quien aún no lo cursa, los
 * componentes de su ruta según su último grado, bloqueados; el siguiente, con «Hablar con un
 * tutor». En la app no se paga (las tiendas cobran el contenido digital con su sistema).
 */
export function Bachillerato({
  offer,
  onChanged,
}: {
  offer: BachilleratoOffer;
  onChanged: () => unknown;
}) {
  const { route, lastApprovedGrade: grade, components } = offer;
  if (!route || grade === null) {
    return (
      <Stack gap="3">
        <Text variant="title">{t.title}</Text>
        <Text tone="muted">{t.noGrade}</Text>
        <GradePicker initial={null} onSaved={onChanged} />
      </Stack>
    );
  }
  const [next, ...rest] = components;
  return (
    <Stack gap="3">
      <Text variant="title">{t.title}</Text>
      <Text>{t.route(grade, route.startGrade, route.components)}</Text>
      {offer.isMinor && <Message tone="info">{t.minor}</Message>}
      <Swap id={`offer:${grade}`}>
        <Stack gap="3">
          {next && (
            <Section title={t.next}>
              <ListItem
                title={next.name}
                description={`${t.component(next.position)} · ${t.locked}`}
                leading={<Icon icon={lock} />}
                trailing={<Badge tone="neutral">{t.locked}</Badge>}
              />
            </Section>
          )}
          {!offer.isMinor && <TutorButton grade={grade} />}
          {rest.length > 0 && (
            <Section>
              {rest.map((c, i) => (
                <ListItem
                  key={c.id}
                  title={c.name}
                  description={`${t.component(c.position)} · ${t.afterPrevious(
                    (i === 0 ? next : rest[i - 1])!.position
                  )}`}
                  leading={<Icon icon={lock} />}
                />
              ))}
            </Section>
          )}
        </Stack>
      </Swap>
      <Disclosure title={t.change}>
        <GradePicker initial={grade} onSaved={onChanged} />
      </Disclosure>
    </Stack>
  );
}
