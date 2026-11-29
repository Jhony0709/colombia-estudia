import { Stack } from 'expo-router';

export default function SubmissionsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

export { ErrorBoundary } from '../../../src/ui/ErrorScreen';
