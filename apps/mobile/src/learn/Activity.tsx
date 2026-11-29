import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BottomSheet,
  Button,
  Disclosure,
  Message,
  Segmented,
  Stack,
  Text,
  TextArea,
} from '@fluxus-ui/native';
import { AttachmentGrid } from '@fluxus-ui/native/icon';
import { ApiError } from '../api';
import { copy } from '../copy';
import {
  check,
  MAX_BYTES,
  MAX_PHOTOS,
  prepare,
  send,
  sizeOf,
  upload,
  type Content,
  type Picked,
  type SubmissionView,
} from './submit';
import { choosePdf, choosePhotos, takePhoto } from './pick';

const t = copy.learn.activity;
type Accepts = 'TEXT' | 'FILE' | 'TEXT_OR_FILE';
type Mode = 'write' | 'upload';
type Phase = 'idle' | 'checking' | 'preparing' | 'uploading' | 'sending';

export interface ActivitySpec {
  html: string | null;
  accepts: Accepts;
  prompts: string[];
  autoApprove: boolean;
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
const mb = (bytes: number) => Math.ceil(bytes / (1024 * 1024));

/** El HTML saneado de las instrucciones, en texto: sin otra WebView en la pantalla. */
export function plainText(html: string): string {
  return html
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<br\s*\/?>|<\/(p|li|h\d|div|ul|ol)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Lo ya escrito, en el orden de los enunciados de hoy (como la web). */
const answersFrom = (prompts: string[], submission: SubmissionView | null) =>
  prompts.map(
    (prompt, i) =>
      submission?.answers.find((a) => a.prompt === prompt)?.answer ??
      submission?.answers[i]?.answer ??
      ''
  );

/** La actividad de un tema (reference/03-ui/movil.md, M2, «La actividad»). */
export function Activity({
  assignmentId,
  activity,
  submission,
  onSent,
}: {
  assignmentId: string;
  activity: ActivitySpec;
  submission: SubmissionView | null;
  onSent: (sent: SubmissionView) => void | Promise<unknown>;
}) {
  const { accepts, prompts } = activity;
  const hasPrompts = prompts.length > 0;
  const choose = accepts === 'TEXT_OR_FILE' && hasPrompts;
  const [mode, setMode] = useState<Mode>(accepts === 'FILE' ? 'upload' : 'write');
  const [editing, setEditing] = useState(!submission || submission.status === 'RETURNED');
  const [answers, setAnswers] = useState(() => answersFrom(prompts, submission));
  const [text, setText] = useState(submission?.text ?? '');
  const [picked, setPicked] = useState<Picked[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const { bottom } = useSafeAreaInsets();

  // Qué se pide en pantalla: con elección, una cosa u otra; sin ella, lo que admite.
  const wantsText = accepts !== 'FILE' && (!choose || mode === 'write');
  const wantsFile = accepts !== 'TEXT' && (!choose || mode === 'upload');
  const photos = picked.filter((p) => p.kind === 'photo').length;

  const content = (): Content => {
    if (!wantsText) return {};
    return hasPrompts
      ? { answers: answers.map((a) => a.trim()) }
      : { text: text.trim() || undefined };
  };

  const missing = (() => {
    const file = wantsFile && picked.length > 0;
    if (accepts === 'FILE' || (choose && mode === 'upload')) return file ? null : t.missing.file;
    if (hasPrompts) {
      const left = answers.filter((a) => a.trim() === '').length;
      return left > 0 ? t.missing.answers(left) : null;
    }
    if (accepts === 'TEXT') return text.trim() ? null : t.missing.text;
    return text.trim() || file ? null : t.missing.empty;
  })();

  const add = (more: Picked[] | Picked | null) => {
    setError(null);
    if (!more) return;
    const list = Array.isArray(more) ? more : [more];
    const [head] = list;
    if (!head) return;
    if (head.kind === 'pdf') {
      if (head.size > MAX_BYTES) return setError(t.tooBig(mb(head.size)));
      return setPicked([head]);
    }
    // Un PDF no se mezcla con fotos: las fotos lo reemplazan.
    setPicked((now) => [...now.filter((p) => p.kind === 'photo'), ...list].slice(0, MAX_PHOTOS));
  };

  const submit = async () => {
    setError(null);
    const body = content();
    const withFile = wantsFile && picked.length > 0;
    try {
      setPhase('checking');
      await check(assignmentId, body, withFile);
      let fileAssetId: string | null = null;
      if (withFile) {
        setPhase('preparing');
        const file = await prepare(picked).catch(() => {
          throw new Error(t.errors.prepare);
        });
        if (sizeOf(file) > MAX_BYTES) throw new Error(t.tooBig(mb(sizeOf(file))));
        setPhase('uploading');
        fileAssetId = await upload(file).catch((failure: unknown) => {
          throw failure instanceof ApiError ? failure : new Error(t.errors.upload);
        });
      }
      setPhase('sending');
      const sent = await send(assignmentId, body, fileAssetId);
      setPhase('idle');
      await onSent(sent);
    } catch (failure) {
      setPhase('idle');
      setError(failure instanceof Error && failure.message ? failure.message : t.errors.send);
      throw failure;
    }
  };

  const status = submission && !editing ? submission.status : null;

  return (
    <Stack gap="3">
      <Text variant="title">{t.title}</Text>
      {activity.html && (
        <Disclosure title={t.instructions} defaultOpen={!submission}>
          <Text>{plainText(activity.html)}</Text>
        </Disclosure>
      )}
      {submission?.status === 'RETURNED' && (
        <Message tone="warning" title={t.returned.title}>
          {submission.feedback ? `${submission.feedback}\n\n${t.returned.body}` : t.returned.body}
        </Message>
      )}
      {status === 'APPROVED' && (
        <Message tone="success" title={t.approved.title}>
          {t.approved.body(day(submission!.reviewedAt ?? submission!.submittedAt))}
        </Message>
      )}
      {status === 'SUBMITTED' && (
        <>
          <Message tone="info" title={t.submitted.title}>
            {t.submitted.body(day(submission!.submittedAt))}
          </Message>
          <Button variant="secondary" onPress={() => setEditing(true)}>
            {t.submitted.replace}
          </Button>
        </>
      )}
      {editing && (
        <>
          {choose && (
            <Segmented
              label={t.modesLabel}
              items={[
                { key: 'write', label: t.modes.write },
                { key: 'upload', label: t.modes.upload },
              ]}
              value={mode}
              onChange={(key) => {
                setError(null);
                setMode(key as Mode);
              }}
            />
          )}
          {wantsText && hasPrompts && (
            <>
              <Text variant="caption" tone="muted">
                {t.answered(answers.filter((a) => a.trim() !== '').length, prompts.length)}
              </Text>
              {prompts.map((prompt, i) => (
                <TextArea
                  key={i}
                  label={t.answerLabel(i + 1, prompt)}
                  value={answers[i]}
                  onChangeText={(value) =>
                    setAnswers((now) => now.map((a, j) => (j === i ? value : a)))
                  }
                />
              ))}
            </>
          )}
          {wantsText && !hasPrompts && (
            <TextArea label={t.textLabel} rows={5} value={text} onChangeText={setText} />
          )}
          {wantsFile && (
            <Stack gap="2">
              <Text variant="caption" tone="muted">
                {t.fileHint}
              </Text>
              <AttachmentGrid
                max={picked[0]?.kind === 'pdf' ? 1 : MAX_PHOTOS}
                items={picked.map((p, i) => ({
                  key: p.uri,
                  kind: p.kind === 'photo' ? ('image' as const) : ('file' as const),
                  uri: p.kind === 'photo' ? p.uri : undefined,
                  name: p.kind === 'pdf' ? p.name : t.photoLabel(i + 1),
                  status: phase === 'uploading' ? ('uploading' as const) : ('ready' as const),
                }))}
                onAdd={() => setAdding(true)}
                onRemove={(key) => setPicked((now) => now.filter((p) => p.uri !== key))}
                labels={t.slots}
              />
            </Stack>
          )}
          <BottomSheet
            open={adding}
            onClose={() => setAdding(false)}
            title={t.addTitle}
            inset={bottom}
          >
            <Stack gap="2">
              <Button
                variant="secondary"
                disabled={photos >= MAX_PHOTOS}
                onPress={async () => {
                  setAdding(false);
                  const shot = await takePhoto();
                  if (shot === null) setError(t.noCamera);
                  else add(shot);
                }}
              >
                {t.takePhoto}
              </Button>
              <Button
                variant="secondary"
                disabled={photos >= MAX_PHOTOS}
                onPress={async () => {
                  setAdding(false);
                  add(await choosePhotos(MAX_PHOTOS - photos));
                }}
              >
                {t.choosePhotos}
              </Button>
              <Button
                variant="secondary"
                onPress={async () => {
                  setAdding(false);
                  add(await choosePdf());
                }}
              >
                {t.choosePdf}
              </Button>
            </Stack>
          </BottomSheet>
          {error && <Message tone="danger">{error}</Message>}
          <View>
            <Button variant="primary" feedback disabled={missing !== null} onPress={submit}>
              {missing ?? (submission ? t.resend : t.send)}
            </Button>
          </View>
          {phase !== 'idle' && (
            <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
              {t.phase[phase]}
            </Text>
          )}
          {submission?.status === 'SUBMITTED' && (
            <Button variant="ghost" onPress={() => setEditing(false)}>
              {t.cancel}
            </Button>
          )}
        </>
      )}
    </Stack>
  );
}
