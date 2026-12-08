import { useVideoConfig } from 'remotion';

/** Vertical (Short, 1080×1920) u horizontal (1920×1080). */
export function useFmt() {
  const { width, height } = useVideoConfig();
  return { v: height > width, W: width, H: height };
}
