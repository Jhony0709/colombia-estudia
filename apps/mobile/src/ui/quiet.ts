import { useReducedMotion } from 'react-native-reanimated';

/** Movimiento reducido en el sistema: la marca no se mueve. Aparte para que las pruebas lo fijen. */
export const useQuiet = (): boolean => useReducedMotion();
