import { useCallback, useContext, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { StatusBar, setStatusBarStyle } from 'expo-status-bar';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { bell } from '@fluxus-ui/icons';
import { Text, useTheme } from '@fluxus-ui/native';
import { Icon } from '@fluxus-ui/native/icon';
import { Screen, useScrollHide } from '@fluxus-ui/native/screen';
import type { theme as alba } from '../../theme/alba';
import { copy } from '../copy';
import { HelpAction } from './help';
import {
  BlurIn,
  EntranceClock,
  LEXEND,
  MovingWave,
  WAVE_H,
  useEntrance,
  useFill,
} from './brandMotion';

export { LEXEND };

const LOGO = require('../../assets/brand/alba-logo-white.png');
const LOGO_RATIO = 1229 / 400;

export interface Photo {
  source: ImageSourcePropType;
  /** Ancho / alto de la imagen. */
  ratio: number;
  /** Dónde queda el centro de interés, de 0 a 1: lo que se ve al recortar. */
  focus?: { x?: number; y?: number };
}

/** Una foto que cubre su caja sin `object-position`: se escala y se corre hacia el foco. */
function Cover({
  photo,
  width,
  height,
  style,
}: {
  photo: Photo;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
}) {
  const scale = Math.max(width / photo.ratio, height) / height;
  const h = height * scale;
  const w = h * photo.ratio;
  const left = -(w - width) * (photo.focus?.x ?? 0.5);
  const top = -(h - height) * (photo.focus?.y ?? 0.5);
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]}>
      <Image
        source={photo.source}
        accessibilityIgnoresInvertColors
        style={{ position: 'absolute', width: w, height: h, left, top }}
      />
    </View>
  );
}

/** La barra de estado en claro mientras la pantalla está a la vista: las pestañas siguen montadas. */
function FocusLight({ mode }: { mode: 'light' | 'dark' }) {
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      // Al salir, la del modo de la app, que puede no ser el del sistema (Perfil, 30/11).
      return () => setStatusBarStyle(mode === 'dark' ? 'light' : 'dark');
    }, [mode])
  );
  return null;
}

/** «Volver» sobre el azul, para las pantallas que se abren encima. */
function Back({ onPress }: { onPress: () => void }) {
  const theme = useTheme<typeof alba>();
  return (
    <Pressable
      role="button"
      aria-label={copy.back}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.size['space.1'],
        minHeight: theme.size['target.min'],
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24" aria-hidden>
        <Path
          d="M15 6l-6 6 6 6"
          fill="none"
          stroke={theme.color['app.brand.on-navy']}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <Text weight="medium" style={{ color: theme.color['app.brand.on-navy'] }}>
        {copy.back}
      </Text>
    </Pressable>
  );
}

/** La campana de Mi ruta, con las no leídas encima (30/11). */
export function Bell({ unread, onPress }: { unread: number; onPress: () => void }) {
  const theme = useTheme<typeof alba>();
  const c = theme.color;
  return (
    <Pressable
      role="button"
      aria-label={copy.bell(unread)}
      onPress={onPress}
      style={({ pressed }) => ({
        width: theme.size['target.min'],
        height: theme.size['target.min'],
        borderRadius: theme.size['radius.full'],
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.12)',
      })}
    >
      <Icon icon={bell} color={c['app.brand.on-navy']} />
      {unread > 0 && (
        <View
          aria-hidden
          style={{
            position: 'absolute',
            top: 2,
            right: 2,
            minWidth: 18,
            height: 18,
            paddingHorizontal: 4,
            borderRadius: 9,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c['app.brand.on-navy'],
          }}
        >
          <Text variant="caption" weight="bold" style={{ color: c['app.brand.navy'] }}>
            {unread > 99 ? '99+' : String(unread)}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export interface BrandHeaderProps {
  title: string;
  /** Encima del título, en versalitas: el programa, por ejemplo. */
  eyebrow?: string;
  subtitle?: string;
  /** A lo ancho, arriba (Acceso, Perfil). */
  banner?: Photo;
  /** A la derecha, recortada en arco (la Cuenta del equipo). */
  portrait?: Photo;
  /** Junto al logo: la campana, por ejemplo. */
  trailing?: ReactNode;
  /** Dentro del azul, bajo el título: el avance, un número. */
  children?: ReactNode;
  /** Fuera de la navegación (Acceso): sin foco que mirar. */
  outside?: boolean;
  /** Se abre encima de otra: lleva «Volver». */
  onBack?: () => void;
  /** Qué pantalla es, para moverse una sola vez por sesión. Por defecto, el título. */
  motionKey?: string;
}

/** La cabecera de marca (reference/03-ui/movil.md, «Marca y movimiento»). */
export function BrandHeader({
  title,
  eyebrow,
  subtitle,
  banner,
  portrait,
  trailing,
  children,
  outside = false,
  onBack,
  motionKey,
}: BrandHeaderProps) {
  const theme = useTheme<typeof alba>();
  // Sin proveedor (las pruebas), sin margen.
  const top = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const { width } = useWindowDimensions();
  const c = theme.color;
  const gutter = theme.size['layout.gutter'] + theme.size['space.2'];
  const bannerH = top + 150;
  const portraitW = Math.round(width * 0.46);
  // Una vez por pantalla y sesión (30/11): la llave es la pantalla.
  const entrance = useEntrance(motionKey ?? title);
  return (
    <View>
      {outside ? <StatusBar style="light" /> : <FocusLight mode={theme.mode} />}
      {/* Al tirar para actualizar, por encima se ve azul marino y no la página. */}
      <View
        style={{
          position: 'absolute',
          top: -1000,
          left: 0,
          right: 0,
          height: 1000,
          backgroundColor: c['app.brand.navy'],
        }}
      />
      {banner && (
        <>
          <Cover photo={banner} width={width} height={bannerH} />
          {/* De la foto al azul, la misma curva. */}
          <Svg
            width="100%"
            height={WAVE_H}
            viewBox="0 0 390 36"
            preserveAspectRatio="none"
            aria-hidden
            style={{ marginTop: -WAVE_H }}
          >
            <Path d="M0 30 C 110 0, 230 44, 390 10 V36 H0 Z" fill={c['app.brand.navy']} />
            <Path
              d="M0 30 C 110 0, 230 44, 390 10"
              fill="none"
              stroke={c['app.brand.yellow']}
              strokeWidth={3}
            />
          </Svg>
        </>
      )}
      <View
        style={{
          backgroundColor: c['app.brand.navy'],
          paddingTop: banner ? theme.size['space.4'] : top + theme.size['space.4'],
          paddingHorizontal: gutter,
          paddingBottom: theme.size['space.2'],
          gap: theme.size['space.3'],
          minHeight: portrait ? top + 220 : undefined,
        }}
      >
        {portrait && (
          <Cover
            photo={portrait}
            width={portraitW}
            height={top + 220}
            style={{
              position: 'absolute',
              right: 0,
              top: 0,
              borderTopLeftRadius: portraitW * 0.6,
            }}
          />
        )}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: theme.size['target.min'],
          }}
        >
          {onBack && <Back onPress={onBack} />}
          <Image
            source={LOGO}
            accessibilityLabel="ALBA Futuro Educativo"
            style={{ width: 30 * LOGO_RATIO, height: 30 }}
            resizeMode="contain"
          />
          {trailing}
        </View>
        <BlurIn entrance={entrance} from={120}>
          <View
            style={{
              gap: theme.size['space.1'],
              maxWidth: portrait ? width - portraitW - gutter : undefined,
            }}
          >
            {eyebrow && (
              <Text
                variant="caption"
                weight="medium"
                style={{
                  color: c['app.brand.on-navy-muted'],
                  letterSpacing: 1.2,
                  textTransform: 'uppercase',
                }}
              >
                {eyebrow}
              </Text>
            )}
            <Text
              variant="heading"
              style={{
                fontFamily: LEXEND.bold,
                fontWeight: undefined,
                color: c['app.brand.on-navy'],
                letterSpacing: -0.4,
              }}
            >
              {title}
            </Text>
            {subtitle && <Text style={{ color: c['app.brand.on-navy-muted'] }}>{subtitle}</Text>}
          </View>
        </BlurIn>
        {children !== undefined && (
          <EntranceClock.Provider value={entrance.t}>
            <BlurIn entrance={entrance} from={190}>
              {children}
            </BlurIn>
          </EntranceClock.Provider>
        )}
      </View>
      <MovingWave t={entrance.t} />
    </View>
  );
}

/** El avance sobre el azul: la cifra en Atkinson y la barra amarilla (el número también se lee). */
export function BrandProgress({
  value,
  max,
  text,
  label,
}: {
  value: number;
  max: number;
  text: string;
  label: string;
}) {
  const theme = useTheme<typeof alba>();
  const c = theme.color;
  const share = max > 0 ? Math.min(1, value / max) : 0;
  const fill = useFill(share);
  return (
    <View style={{ gap: theme.size['space.2'] }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: c['app.brand.on-navy'], fontVariant: ['tabular-nums'] }}>{text}</Text>
        <Text
          weight="bold"
          style={{ color: c['app.brand.on-navy'], fontVariant: ['tabular-nums'] }}
        >{`${Math.round(share * 100)} %`}</Text>
      </View>
      <View
        accessible
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        style={{
          height: 10,
          borderRadius: 5,
          backgroundColor: 'rgba(255,255,255,0.18)',
          overflow: 'hidden',
        }}
      >
        <Animated.View
          testID="brand-progress-fill"
          style={[{ height: 10, borderRadius: 5, backgroundColor: c['app.brand.yellow'] }, fill]}
        />
      </View>
    </View>
  );
}

/** Una pantalla con la cabecera de marca: llega hasta arriba, bajo la barra del sistema. */
export function BrandScreen({
  header,
  onRefresh,
  help = false,
  children,
}: {
  header: ReactNode;
  onRefresh?: () => Promise<unknown>;
  /** La ayuda flotante del estudiante (14/12): va como hermana de `Screen` y se va al bajar. */
  help?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const hide = useScrollHide();
  return (
    <>
      <Screen
        scroll
        edges={['left', 'right', 'bottom']}
        padded={false}
        onRefresh={onRefresh}
        scrollProps={help ? hide.scrollProps : undefined}
      >
        {header}
        <View
          style={{
            paddingHorizontal: theme.size['layout.gutter'],
            paddingTop: theme.size['space.2'],
            paddingBottom: theme.size['space.8'],
            gap: theme.size['space.4'],
          }}
        >
          {children}
        </View>
      </Screen>
      {help && <HelpAction scroller={hide} />}
    </>
  );
}

export const PHOTOS = {
  access: {
    source: require('../../assets/photos/login-woman.jpg'),
    ratio: 1086 / 1448,
    focus: { y: 0.28 },
  },
  profile: {
    source: require('../../assets/photos/aprender-hero-wide.webp'),
    ratio: 1600 / 500,
    focus: { x: 0.82, y: 0.4 },
  },
  team: {
    source: require('../../assets/photos/banner-student.jpg'),
    ratio: 1145 / 1374,
    focus: { x: 0.6, y: 0.3 },
  },
} satisfies Record<string, Photo>;

/** Un número grande sobre el azul: cuántas esperan. */
export function BrandCount({ value, label }: { value: number; label: string }) {
  const theme = useTheme<typeof alba>();
  const c = theme.color;
  return (
    <View
      accessible
      accessibilityLabel={`${value} ${label}`}
      style={{ flexDirection: 'row', alignItems: 'baseline', gap: theme.size['space.2'] }}
    >
      <Text
        variant="display"
        weight="bold"
        style={{ color: c['app.brand.on-navy'], fontVariant: ['tabular-nums'] }}
      >
        {String(value)}
      </Text>
      <Text style={{ color: c['app.brand.on-navy-muted'] }}>{label}</Text>
    </View>
  );
}

/** Lo que va bajo la cabecera en una pantalla de lista. */
export const LIST_EDGES = ['left', 'right', 'bottom'] as const;
