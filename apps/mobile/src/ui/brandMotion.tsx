import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { feel, ms, Text, useTheme } from '@fluxus-ui/native';
import type { theme as alba } from '../../theme/alba';
import { useQuiet } from './quiet';

/**
 * El movimiento de la marca (reference/03-ui/movil.md, «Marca y movimiento», F3): un solo reloj de 0 a 1
 * por cabecera, y cada parte se mueve en su tramo. Solo transform, opacidad y el trazo.
 */
const TOTAL = 1000;
/** Lexend solo en los títulos de marca (PRODUCT_DECISIONS.md, 30/11); la carga `app/_layout.tsx`. */
export const LEXEND = { semibold: 'Lexend-SemiBold', bold: 'Lexend-Bold' } as const;
export const WAVE_H = 36;
/** Cuánto desenfoca el velo al empezar, de los 100 de expo-blur. */
const DEPTH = 30;

const Veil = Animated.createAnimatedComponent(BlurView);

const settle = Easing.out(Easing.back(1.4));
const ease = Easing.out(Easing.cubic);

/** De 0 a 1 entre `from` y `to` (ms del reloj), con su curva. */
function span(t: number, from: number, to: number, curve: (x: number) => number): number {
  'worklet';
  const x = Math.min(1, Math.max(0, (t * TOTAL - from) / (to - from)));
  return curve(x);
}

/** Lo que ya se movió en esta sesión: cada pantalla, una vez. */
const played = new Set<string>();
export const forgetPlayed = () => played.clear();

export interface Entrance {
  t: SharedValue<number>;
  /** Mientras se mueve: el velo solo existe entonces. */
  moving: boolean;
}

/** El reloj de una cabecera. Con movimiento reducido, o ya vista, llega en 1 y no se mueve. */
export function useEntrance(key: string): Entrance {
  const reduced = useQuiet();
  const [first] = useState(() => !reduced && !played.has(key));
  const t = useSharedValue(first ? 0 : 1);
  const [moving, setMoving] = useState(first);
  useEffect(() => {
    if (!first) return;
    played.add(key);
    t.value = withTiming(1, {
      duration: ms(TOTAL),
      easing: Easing.linear,
      reduceMotion: ReduceMotion.System,
    });
    const done = setTimeout(() => setMoving(false), ms(TOTAL) + 50);
    return () => clearTimeout(done);
  }, [first, key, t]);
  return { t, moving };
}

/** La ola: corre y se asienta con un rebote leve; luego se dibuja su línea amarilla. */
export function MovingWave({ t }: { t: SharedValue<number> }) {
  const theme = useTheme<typeof alba>();
  const { width } = useWindowDimensions();
  const c = theme.color;
  const slide = useAnimatedStyle(() => {
    const p = span(t.value, 0, 500, settle);
    return { transform: [{ translateX: -0.5 * width * p }, { scaleY: 0.15 + 0.85 * p }] };
  });
  // La línea se dibuja de izquierda a derecha: su capa se destapa.
  const draw = useAnimatedStyle(() => ({ width: 1.5 * width * span(t.value, 180, 700, ease) }));
  return (
    <View style={{ height: WAVE_H, overflow: 'hidden' }} aria-hidden>
      <Animated.View
        style={[{ width: width * 1.5, height: WAVE_H, transformOrigin: 'top' }, slide]}
      >
        {/* 1,5 anchos: la parte de la derecha es la ola en reposo. */}
        <Svg width="100%" height={WAVE_H} viewBox="0 0 585 36" preserveAspectRatio="none">
          <Path
            d="M0 0 H585 V12 C 465 42, 325 2, 195 26 C 130 38, 60 10, 0 20 Z"
            fill={c['app.brand.navy']}
          />
        </Svg>
        <Animated.View
          style={[
            { position: 'absolute', top: 0, left: 0, height: WAVE_H, overflow: 'hidden' },
            draw,
          ]}
        >
          <Svg width={width * 1.5} height={WAVE_H} viewBox="0 0 585 36" preserveAspectRatio="none">
            <Path
              d="M0 20 C 60 10, 130 38, 195 26 C 325 2, 465 42, 585 12"
              fill="none"
              stroke={c['app.brand.yellow']}
              strokeWidth={3}
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * Entra desenfocado: aparece y sube 6 px; en iOS, un velo de expo-blur encima baja de 30 a 0 (en iOS
 * `filter` no tiene `blur`). En Android solo aparece y sube.
 */
export function BlurIn({
  entrance,
  from,
  children,
}: {
  entrance: Entrance;
  /** Cuándo empieza, en ms del reloj: la cascada. */
  from: number;
  children: ReactNode;
}) {
  const { t, moving } = entrance;
  const to = from + 320;
  const body = useAnimatedStyle(() => {
    const p = span(t.value, from, to, ease);
    return { opacity: p, transform: [{ translateY: 6 * (1 - p) }] };
  });
  const veil = useAnimatedProps(() => ({ intensity: DEPTH * (1 - span(t.value, from, to, ease)) }));
  return (
    <Animated.View testID="brand-blur-in" style={body}>
      {children}
      {moving && Platform.OS === 'ios' && (
        <Veil
          pointerEvents="none"
          tint="dark"
          animatedProps={veil}
          style={StyleSheet.absoluteFill}
        />
      )}
    </Animated.View>
  );
}

/** El reloj de la cabecera, para lo que va dentro de ella (la barra de avance). */
export const EntranceClock = createContext<SharedValue<number> | null>(null);

/** La barra de avance se llena hasta su valor; fuera de una cabecera, ya llena. */
export function useFill(share: number) {
  const clock = useContext(EntranceClock);
  const still = useSharedValue(1);
  const t = clock ?? still;
  return useAnimatedStyle(() => ({
    width: `${share * 100 * span(t.value, 380, 980, ease)}%`,
  }));
}

/** «Tema completado»: el sol del logo sale tras las olas, y el teléfono vibra. */
export function Celebration({ title, body }: { title: string; body: string }) {
  const theme = useTheme<typeof alba>();
  const c = theme.color;
  const reduced = useQuiet();
  const t = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    feel('success');
    AccessibilityInfo.announceForAccessibility(`${title}. ${body}`);
    if (reduced) return;
    t.value = withTiming(1, {
      duration: ms(TOTAL),
      easing: Easing.linear,
      reduceMotion: ReduceMotion.System,
    });
  }, [body, reduced, t, title]);
  const sun = useAnimatedStyle(() => ({
    transform: [{ translateY: 70 * (1 - span(t.value, 80, 720, settle)) }],
  }));
  const waves = useAnimatedStyle(() => {
    const p = span(t.value, 0, 480, settle);
    return { transform: [{ scaleY: 0.2 + 0.8 * p }] };
  });
  const text = useAnimatedStyle(() => {
    const p = span(t.value, 420, 760, ease);
    return { opacity: p, transform: [{ translateY: 6 * (1 - p) }] };
  });
  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${body}`}
      style={{
        borderRadius: theme.size['radius.card'],
        backgroundColor: c['app.brand.navy'],
        overflow: 'hidden',
        paddingBottom: theme.size['space.5'],
      }}
    >
      <View style={{ height: 150 }} aria-hidden>
        <Animated.View style={[{ position: 'absolute', top: 24, alignSelf: 'center' }, sun]}>
          <Svg width={112} height={112} viewBox="0 0 112 112">
            <Circle cx={56} cy={56} r={56} fill={c['app.brand.yellow']} />
          </Svg>
        </Animated.View>
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 80,
              transformOrigin: 'bottom',
            },
            waves,
          ]}
        >
          <Svg width="100%" height={80} viewBox="0 0 390 80" preserveAspectRatio="none">
            <Path
              d="M0 30 C 90 0, 170 60, 260 24 C 310 6, 350 12, 390 18 V80 H0 Z"
              fill={c['app.brand.blue']}
            />
            <Path
              d="M0 52 C 100 26, 200 76, 300 44 C 340 32, 370 34, 390 38 V80 H0 Z"
              fill={c['app.brand.sky']}
            />
            <Path d="M0 70 C 110 50, 220 92, 390 60 V80 H0 Z" fill={c['app.brand.navy']} />
          </Svg>
        </Animated.View>
      </View>
      <Animated.View
        style={[
          {
            alignItems: 'center',
            paddingHorizontal: theme.size['space.5'],
            gap: theme.size['space.1'],
          },
          text,
        ]}
      >
        <Text
          variant="heading"
          style={{
            fontFamily: LEXEND.bold,
            fontWeight: undefined,
            color: c['app.brand.on-navy'],
            textAlign: 'center',
          }}
        >
          {title}
        </Text>
        <Text style={{ color: c['app.brand.on-navy-muted'], textAlign: 'center' }}>{body}</Text>
      </Animated.View>
    </View>
  );
}
