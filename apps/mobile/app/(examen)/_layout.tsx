import { Redirect, Stack } from 'expo-router';
import { homeOf } from '../../src/roles';
import { useSession } from '../../src/SessionProvider';

/** Un examen se abre encima de las pestañas, como el modo tarea de la web: sin barra abajo. */
export default function ExamLayout() {
  const { state } = useSession();
  if (state.kind !== 'in' || homeOf(state.me) !== '/aprender') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}

export { ErrorBoundary } from '../../src/ui/ErrorScreen';
