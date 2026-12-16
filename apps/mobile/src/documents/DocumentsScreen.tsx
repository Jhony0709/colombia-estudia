import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BottomSheet,
  Button,
  ConfirmDialog,
  EmptyState,
  ListItem,
  Message,
  Select,
  Skeleton,
  Stack,
  Swap,
  Text,
  TextField,
  useToast,
} from '@fluxus-ui/native';
import { Screen } from '@fluxus-ui/native/screen';
import { copy } from '../copy';
import { longDate } from '../learn/format';
import { choosePdf, choosePhotos, takePhoto } from '../learn/pick';
import { MAX_PHOTOS, prepare, sizeOf, type Picked } from '../learn/submit';
import { useSession } from '../SessionProvider';
import { openBrowser } from '../ui/browser';
import {
  DOCUMENT_KINDS,
  MAX_DOCUMENT_BYTES,
  deleteDocument,
  documentUrl,
  listDocuments,
  uploadDocument,
  type DocumentKind,
  type PersonDocument,
} from './api';

const t = copy.documents;
const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1).replace('.', ',');

/** «Mis documentos» (15/12, como `/aprender/documentos` de la web): ver, subir y borrar los suyos. */
export function DocumentsScreen() {
  const router = useRouter();
  const toast = useToast();
  const { bottom } = useSafeAreaInsets();
  const { state } = useSession();
  const personId = state.kind === 'in' ? state.me.person.id : null;
  const [items, setItems] = useState<PersonDocument[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<PersonDocument | null>(null);
  const [deleting, setDeleting] = useState<PersonDocument | null>(null);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [kind, setKind] = useState<DocumentKind>('GRADE_CERTIFICATE');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!personId) return;
    try {
      setItems(await listDocuments(personId));
      setFailed(false);
    } catch (failure) {
      setFailed(true);
      throw failure;
    }
  }, [personId]);
  useFocusEffect(
    useCallback(() => {
      load().catch(() => undefined);
    }, [load])
  );

  const add = (list: Picked[] | Picked | null) => {
    const next = Array.isArray(list) ? list : list ? [list] : [];
    if (next.length === 0) return;
    setError(null);
    // Un PDF va solo; varias fotos se juntan en un PDF, como en las entregas.
    setPicked(next[0]?.kind === 'pdf' ? next.slice(0, 1) : next.slice(0, MAX_PHOTOS));
    const first = next[0];
    if (!name && first?.kind === 'pdf') setName(first.name.replace(/\.[^.]+$/, '').slice(0, 80));
  };

  const upload = async () => {
    if (!personId || picked.length === 0 || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const file = await prepare(picked);
      if (sizeOf(file) > MAX_DOCUMENT_BYTES) {
        setError(t.tooBig(mb(sizeOf(file))));
        return;
      }
      await uploadDocument(personId, file, kind, name.trim());
      toast({ title: t.uploaded(name.trim()), tone: 'success' });
      setPicked([]);
      setName('');
      await load().catch(() => undefined);
    } catch {
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  };

  const open = async (doc: PersonDocument) => {
    setChosen(null);
    try {
      await openBrowser(await documentUrl(doc.id));
    } catch {
      toast({ title: t.openFailed, tone: 'danger' });
    }
  };

  return (
    <Screen scroll>
      <Button variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => router.back()}>
        {copy.learn.lesson.back}
      </Button>
      <Text variant="heading">{t.title}</Text>
      <Text tone="muted">{t.description}</Text>
      {failed && (
        <>
          <Message tone="danger">{copy.loadFailed}</Message>
          <Button variant="secondary" onPress={load}>
            {copy.retry}
          </Button>
        </>
      )}
      <Swap id={items === null ? 'loading' : items.length === 0 ? 'empty' : 'list'}>
        {items === null ? (
          <Stack>
            <Skeleton height={56} />
            <Skeleton height={56} />
          </Stack>
        ) : items.length === 0 ? (
          <EmptyState title={t.empty} />
        ) : (
          <Stack gap="1">
            {items.map((doc) => (
              <ListItem
                key={doc.id}
                title={doc.name}
                description={[
                  t.kinds[doc.kind],
                  longDate(doc.createdAt),
                  doc.uploadedBy ? t.uploadedBy(doc.uploadedBy) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                accessibilityHint={t.actions(doc.name)}
                onPress={() => setChosen(doc)}
              />
            ))}
          </Stack>
        )}
      </Swap>

      <Stack gap="3">
        <Text variant="title">{t.add}</Text>
        <Select
          label={t.kind}
          options={DOCUMENT_KINDS.map((k) => ({ value: k, label: t.kinds[k] }))}
          value={kind}
          onChange={setKind}
          inset={bottom}
        />
        <TextField label={t.name} value={name} onChangeText={setName} maxLength={80} />
        <Button variant="secondary" onPress={() => setAdding(true)}>
          {picked.length > 0 ? t.picked(picked.length) : t.choosePdf}
        </Button>
        <Text variant="caption" tone="muted">
          {t.hint}
        </Text>
        {error && <Message tone="danger">{error}</Message>}
        <Button
          variant="primary"
          disabled={busy || picked.length === 0 || !name.trim()}
          onPress={upload}
        >
          {busy ? t.uploading : t.upload}
        </Button>
      </Stack>

      <BottomSheet open={adding} onClose={() => setAdding(false)} title={t.add} inset={bottom}>
        <Stack gap="2">
          <Button
            variant="secondary"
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
            onPress={async () => {
              setAdding(false);
              add(await choosePhotos(MAX_PHOTOS));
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

      <BottomSheet
        open={chosen !== null}
        onClose={() => setChosen(null)}
        title={chosen?.name ?? ''}
        inset={bottom}
      >
        <Stack gap="2">
          <Button variant="secondary" onPress={() => (chosen ? open(chosen) : undefined)}>
            {t.open}
          </Button>
          <Button
            variant="danger"
            onPress={() => {
              setDeleting(chosen);
              setChosen(null);
            }}
          >
            {t.delete}
          </Button>
        </Stack>
      </BottomSheet>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t.deleteTitle(deleting?.name ?? '')}
        description={t.deleteConfirm}
        confirm={t.delete}
        cancel={t.cancel}
        confirmVariant="danger"
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await deleteDocument(deleting.id);
            await load().catch(() => undefined);
          } catch (failure) {
            toast({ title: t.deleteFailed, tone: 'danger' });
            throw failure;
          }
        }}
      />
    </Screen>
  );
}
