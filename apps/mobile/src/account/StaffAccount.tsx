import { ListItem, Section, Text } from '@fluxus-ui/native';
import { Screen } from '@fluxus-ui/native/screen';
import { copy } from '../copy';
import { PushCard } from '../push/PushCard';
import { canMessage } from '../roles';
import { useSession } from '../SessionProvider';
import { WebLink } from '../ui/WebLink';

/** La pestaña «Cuenta» del equipo: quién entró, los avisos y salir. */
export function StaffAccount() {
  const { state, signOut } = useSession();
  const me = state.kind === 'in' ? state.me : null;
  return (
    <Screen scroll>
      <Text variant="heading">{copy.staffAccount.title}</Text>
      {me && (
        <Section>
          <ListItem title={`${me.person.givenName} ${me.person.familyName}`} />
        </Section>
      )}
      <PushCard always body={me && !canMessage(me) ? copy.push.grader : undefined} />
      <WebLink>{copy.staffAccount.onWeb}</WebLink>
      <Section title={copy.session}>
        <ListItem title={copy.signOut} onPress={signOut} />
      </Section>
    </Screen>
  );
}
