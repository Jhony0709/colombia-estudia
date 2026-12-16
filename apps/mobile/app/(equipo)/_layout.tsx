import { Redirect } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTheme } from '@fluxus-ui/native';
import { copy } from '../../src/copy';
import { canGrade, canMessage, isStaff } from '../../src/roles';
import { useSession } from '../../src/SessionProvider';

const t = copy.tabs;

/** Las pestañas del equipo, según el rol (reference/03-ui/movil.md, «Navegación» y M1b). */
export default function StaffTabs() {
  const theme = useTheme();
  const { state } = useSession();
  if (state.kind !== 'in' || !isStaff(state.me)) return <Redirect href="/" />;
  const advisor = canMessage(state.me);
  return (
    <NativeTabs tintColor={theme.color['text.accent']}>
      <NativeTabs.Trigger name="mensajes" hidden={!advisor}>
        <NativeTabs.Trigger.Label>{t.messages}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="bubble.left.and.bubble.right" md="forum" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="solicitudes" hidden={!advisor}>
        <NativeTabs.Trigger.Label>{t.requests}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="tray" md="inbox" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="seguimiento" hidden={!advisor}>
        <NativeTabs.Trigger.Label>{t.followUp}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.badge.clock" md="person_search" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="entregas" hidden={!canGrade(state.me)}>
        <NativeTabs.Trigger.Label>{t.submissions}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checkmark.rectangle.stack" md="fact_check" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="cuenta">
        <NativeTabs.Trigger.Label>{t.staffAccount}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
