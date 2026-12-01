import { Redirect } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTheme } from '@fluxus-ui/native';
import { copy } from '../../src/copy';
import { homeOf } from '../../src/roles';
import { useSession } from '../../src/SessionProvider';

const t = copy.tabs;

/** Las pestañas del estudiante (reference/03-ui/movil.md, «Navegación»). */
export default function StudentTabs() {
  const theme = useTheme();
  const { state } = useSession();
  if (state.kind !== 'in' || homeOf(state.me) !== '/aprender') return <Redirect href="/" />;
  return (
    <NativeTabs tintColor={theme.color['text.accent']}>
      <NativeTabs.Trigger name="(ruta)">
        <NativeTabs.Trigger.Label>{t.route}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="map" md="map" />
      </NativeTabs.Trigger>
      {/* Oculta por ahora (1/12, PRODUCT_DECISIONS): las fechas aún confunden. */}
      <NativeTabs.Trigger name="calendario" hidden>
        <NativeTabs.Trigger.Label>{t.calendar}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="pagos">
        <NativeTabs.Trigger.Label>{t.payments}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="creditcard" md="account_balance_wallet" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="perfil">
        <NativeTabs.Trigger.Label>{t.profile}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
