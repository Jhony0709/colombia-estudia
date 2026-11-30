import { ListItem, Section } from '@fluxus-ui/native';
import { copy } from '../copy';
import { PushCard } from '../push/PushCard';
import { canMessage } from '../roles';
import { useSession } from '../SessionProvider';
import { BrandHeader, BrandScreen, PHOTOS } from '../ui/brand';
import { WebLink } from '../ui/WebLink';

const ROLES = ['ADMIN', 'OPERATIONS', 'INSTRUCTOR'] as const;

/** La pestaña «Cuenta» del equipo: quién entró, los avisos y salir. */
export function StaffAccount() {
  const { state, signOut } = useSession();
  const me = state.kind === 'in' ? state.me : null;
  const role = ROLES.find((r) => me?.roles.includes(r));
  return (
    <BrandScreen
      header={
        <BrandHeader
          portrait={PHOTOS.team}
          title={me ? `${me.person.givenName} ${me.person.familyName}` : copy.staffAccount.title}
          subtitle={role ? copy.staffAccount.roles[role] : undefined}
        />
      }
    >
      <PushCard always body={me && !canMessage(me) ? copy.push.grader : undefined} />
      <WebLink>{copy.staffAccount.onWeb}</WebLink>
      <Section title={copy.session}>
        <ListItem title={copy.signOut} onPress={signOut} />
      </Section>
    </BrandScreen>
  );
}
