import { useRef, useState, type ComponentRef } from 'react';
import { TextInput } from 'react-native';
import { Button, CodeField, Message, TextField } from '@fluxus-ui/native';
import { copy } from './copy';
import { failure, useSession, type Notice } from './SessionProvider';
import { recover } from './session';
import { BrandHeader, BrandScreen, PHOTOS } from './ui/brand';
import { WebLink } from './ui/WebLink';

function validate(email: string, password: string) {
  const mail = email.trim();
  return {
    email: mail === '' ? copy.emailMissing : mail.includes('@') ? undefined : copy.emailInvalid,
    password: password === '' ? copy.passwordMissing : undefined,
  };
}

function NoticeView({ notice }: { notice: Notice }) {
  return (
    <>
      <Message tone={notice.tone} title={notice.title}>
        {notice.text}
      </Message>
      {notice.link && <WebLink>{copy.openWeb}</WebLink>}
    </>
  );
}

/** «Sin sesión» y el código del segundo factor (reference/03-ui/movil.md, M0). */
export function AccessScreen() {
  const { state, signIn, verify, cancelMfa } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; code?: string }>({});
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  // El botón espera su promesa; el «Ir» del teclado no pasa por él y podría mandar dos veces.
  const sending = useRef(false);
  const notice = state.kind === 'out' || state.kind === 'mfa' ? state.notice : undefined;
  const [recovering, setRecovering] = useState(false);
  const [recovered, setRecovered] = useState<Notice | null>(null);

  async function once(action: () => Promise<void>) {
    if (sending.current) return;
    sending.current = true;
    try {
      await action();
    } finally {
      sending.current = false;
    }
  }

  function submit() {
    const found = validate(email, password);
    setErrors(found);
    if (found.email || found.password) return;
    return once(async () => {
      await signIn(email.trim(), password);
      setPassword('');
    });
  }

  function check(value = code) {
    const missing = /^\d{6}$/.test(value) ? undefined : copy.mfaMissing;
    setErrors({ code: missing });
    if (missing) return;
    return once(async () => {
      await verify(value);
      setCode('');
    });
  }

  function ask() {
    const mail = email.trim();
    const problem =
      mail === '' ? copy.emailMissing : mail.includes('@') ? undefined : copy.emailInvalid;
    setErrors({ email: problem });
    if (problem) return;
    return recover(mail).then(
      (answer) => setRecovered({ tone: 'info', title: copy.recover, text: answer.message }),
      (error: unknown) => {
        setRecovered({ ...failure(error), title: copy.recover });
        throw error;
      }
    );
  }

  if (recovering) {
    return (
      <BrandScreen
        header={<BrandHeader outside title={copy.recover} subtitle={copy.recoverInstructions} />}
      >
        {recovered && <NoticeView notice={recovered} />}
        <TextField
          label={copy.email}
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="username"
          returnKeyType="send"
          onSubmitEditing={() => void ask()?.catch(() => undefined)}
        />
        <Button variant="primary" onPress={ask}>
          {copy.recoverSubmit}
        </Button>
        <Button
          variant="ghost"
          onPress={() => {
            setRecovering(false);
            setRecovered(null);
            setErrors({});
          }}
        >
          {copy.backToLogin}
        </Button>
      </BrandScreen>
    );
  }

  if (state.kind === 'mfa') {
    return (
      <BrandScreen header={<BrandHeader outside title={copy.mfaTitle} subtitle={copy.mfaIntro} />}>
        {notice && <NoticeView notice={notice} />}
        {/* Envía sola al escribir la sexta cifra o al pegar el código. */}
        <CodeField
          label={copy.mfaCode}
          value={code}
          onChange={setCode}
          onComplete={(full) => void check(full)}
          error={errors.code}
          autoFocus
        />
        <Button variant="primary" onPress={() => check()}>
          {copy.mfaSubmit}
        </Button>
        <Button variant="ghost" onPress={cancelMfa}>
          {copy.mfaBack}
        </Button>
      </BrandScreen>
    );
  }

  return (
    <BrandScreen
      header={
        <BrandHeader outside banner={PHOTOS.access} title={copy.title} subtitle={copy.intro} />
      }
    >
      {notice && <NoticeView notice={notice} />}
      <TextField
        label={copy.email}
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
      />
      <TextField
        ref={passwordRef}
        label={copy.password}
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        reveal={{ show: copy.showPassword, hide: copy.hidePassword }}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <Button variant="primary" onPress={submit}>
        {copy.submit}
      </Button>
      <Button
        variant="ghost"
        onPress={() => {
          setErrors({});
          setRecovering(true);
        }}
      >
        {copy.forgot}
      </Button>
    </BrandScreen>
  );
}
