import { useLocalSearchParams } from 'expo-router';
import { Attempt } from '../../../../src/learn/Attempt';

export default function AttemptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Attempt id={id} />;
}
