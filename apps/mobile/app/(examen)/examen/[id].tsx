import { useLocalSearchParams } from 'expo-router';
import { Exam } from '../../../src/learn/Exam';

export default function ExamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Exam id={id} />;
}
