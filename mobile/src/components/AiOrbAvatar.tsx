import { useEffect, useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient as EyeGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation, Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue,
  withDelay, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { haptics } from '../lib/haptics';
import { colors, motion } from '../theme/tokens';

export type AiOrbState = 'idle' | 'thinking' | 'streaming';

const palettes = {
  blue: ['#0d4d9a', colors.sapphire, '#6fb3ff', '#e0eeff', '#1466d8', '#d4ecff'],
  orange: ['#a63e10', '#e27a2a', '#ffb46a', '#ffe8cc', '#e86400', '#ffd9b8'],
  red: ['#a60033', '#e74668', '#ff8aaa', '#ffd6e8', '#df185c', '#ffcde4'],
  green: ['#0d6632', '#2a9d5f', '#6dd187', '#d1fadd', '#0ca852', '#c5f5d8'],
  purple: ['#4a0080', '#8b3fd1', '#c896ff', '#e8d4ff', '#6e2ee0', '#e0c9ff'],
  yellow: ['#8a5500', '#d4a000', '#ffc93a', '#fff5cc', '#d68e00', '#fff0a8'],
  cyan: ['#003d66', '#0a8fb5', '#5dd4ff', '#cdf5ff', '#0a8fb5', '#d0f0ff'],
  pink: ['#7a0055', '#d63384', '#ff6bb3', '#ffe5f5', '#d63384', '#ffd6ed'],
  indigo: ['#2d157a', '#4f46e5', '#8b7eff', '#ddd6ff', '#4f46e5', '#e0d9ff'],
  lime: ['#4a5910', '#84cc16', '#bef264', '#ecfccf', '#84cc16', '#f7fee8'],
  turquoise: ['#1a5555', '#0d9488', '#2dd4bf', '#ccfbf1', '#0d9488', '#c0fdf5'],
  violet: ['#4a2a7a', '#a855f7', '#d8b4fe', '#f3e8ff', '#a855f7', '#ede9fe'],
} as const;

export type AiOrbColor = keyof typeof palettes;

const sizes = {
  sm: { diameter: 32, eyeW: 4, eyeH: 6, gap: 6, y: -2 },
  md: { diameter: 48, eyeW: 6, eyeH: 10, gap: 10, y: -2 },
  lg: { diameter: 64, eyeW: 8, eyeH: 12, gap: 14, y: -4 },
} as const;

// Two fixed SVG paths give each orb the same fine grain on Web, iOS and Android.
function grain(seed: number) {
  const next = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: 720 }, () => {
    const x = (next() * 100).toFixed(2);
    const y = (next() * 100).toFixed(2);
    return `M${x} ${y}h0.44`;
  }).join('');
}

const grainLight = grain(47);
const grainDark = grain(182);
const IdleFrames = [0, 0.88, 0.93, 0.97, 1];
const IdleScales = [1, 1, 0.07, 0.07, 1];
const ActiveFrames = [0, 0.76, 0.84, 0.91, 1];
const ActiveScales = [1, 1, 0.18, 1.08, 1];

export function AiOrbAvatar({
  size = 'md', diameter, shape = 'circle', color = 'blue', state = 'idle',
  blinking = true, interactive = true, onPress, accessibilityLabel = 'AI 助手',
}: {
  size?: keyof typeof sizes;
  diameter?: number;
  shape?: 'circle' | 'square' | 'squircle';
  color?: AiOrbColor;
  state?: AiOrbState;
  blinking?: boolean;
  interactive?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const uid = useId().replace(/\W/g, '');
  const spec = sizes[size];
  const dimension = diameter ?? spec.diameter;
  const scale = dimension / spec.diameter;
  const [core, mid, rim, edge, glow, iris] = palettes[color];
  const radius = shape === 'circle' ? 50 : shape === 'squircle' ? 40 : 0;
  const active = state !== 'idle';
  const reduced = useReducedMotion();
  const duration = active ? 1600 : 3600;
  const phase = useSharedValue(0);
  const rightPhase = useSharedValue(0);
  const glance = useSharedValue(0);
  const pulse = useSharedValue(0);
  const squashX = useSharedValue(1);
  const squashY = useSharedValue(1);

  useEffect(() => {
    phase.set(0);
    rightPhase.set(0);
    if (!reduced && blinking) {
      const blink = () => withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1);
      phase.set(blink());
      rightPhase.set(withDelay(60, blink()));
    }
    return () => { cancelAnimation(phase); cancelAnimation(rightPhase); };
  }, [blinking, duration, phase, reduced, rightPhase]);

  useEffect(() => {
    glance.set(0);
    pulse.set(0);
    if (!reduced) {
      pulse.set(withRepeat(withTiming(1, { duration: motion.orbBreathMs, easing: Easing.inOut(Easing.sin) }), -1, true));
    }
    if (active && !reduced) {
      glance.set(withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), -1, true));
    }
    return () => { cancelAnimation(glance); cancelAnimation(pulse); };
  }, [active, glance, pulse, reduced]);

  const leftEye = useAnimatedStyle(() => ({
    transform: [{ scaleY: interpolate(phase.get(), active ? ActiveFrames : IdleFrames, active ? ActiveScales : IdleScales) }],
  }));
  const rightEye = useAnimatedStyle(() => ({
    transform: [{ scaleY: interpolate(rightPhase.get(), active ? ActiveFrames : IdleFrames, active ? ActiveScales : IdleScales) }],
  }));
  const eyesMotion = useAnimatedStyle(() => ({
    transform: [{ translateX: !active || reduced ? 0 : state === 'thinking'
      ? (glance.get() * 3 - 1.5) * scale
      : Math.sin(glance.get() * 2 * Math.PI) * 0.8 * scale }],
  }));
  const haloMotion = useAnimatedStyle(() => ({
    opacity: reduced ? 0.7 : 0.65 + 0.21 * pulse.get(),
    transform: [{ scale: 1 + 0.055 * pulse.get() }],
  }));
  const tapMotion = useAnimatedStyle(() => ({ transform: [{ scaleX: squashX.get() }, { scaleY: squashY.get() }] }));

  const eye = (
    <EyeGradient
      colors={['#ffffff', iris]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: spec.eyeW * scale, height: spec.eyeH * scale, borderRadius: spec.eyeW * scale }}
    />
  );

  const orb = (
    <Animated.View pointerEvents="none" style={[styles.orb, { width: dimension, height: dimension }, tapMotion]}>
      <Animated.View style={[styles.halo, { width: dimension * 1.76, height: dimension * 1.76 }, haloMotion]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`halo${uid}`}>
              <Stop offset="0.47" stopColor={glow} stopOpacity={0.20} />
              <Stop offset="0.65" stopColor={glow} stopOpacity={0.09} />
              <Stop offset="1" stopColor={glow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={100} height={100} fill={`url(#halo${uid})`} />
        </Svg>
      </Animated.View>
      <Svg width={dimension} height={dimension} viewBox="0 0 100 100">
        <Defs>
          <ClipPath id={`clip${uid}`}><Rect width={100} height={100} rx={radius} /></ClipPath>
          <RadialGradient id={`sphere${uid}`} cx="50%" cy="45%" r="74.3%">
            <Stop offset="0" stopColor={core} />
            <Stop offset="0.4" stopColor={mid} />
            <Stop offset="0.68" stopColor={rim} />
            <Stop offset="1" stopColor={edge} />
          </RadialGradient>
          <RadialGradient id={`shine${uid}`} cx="30%" cy="24%" rx="77%" ry="67%">
            <Stop offset="0" stopColor="#fff" stopOpacity={0.75} />
            <Stop offset="0.5" stopColor="#fff" stopOpacity={0.1} />
            <Stop offset="0.7" stopColor="#fff" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`shade${uid}`} cx="62%" cy="68%" r="70%">
            <Stop offset="0" stopColor="#000" stopOpacity={0.18} />
            <Stop offset="0.55" stopColor="#000" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <G clipPath={`url(#clip${uid})`}>
          <Rect width={100} height={100} fill={`url(#sphere${uid})`} />
          <Path d={grainLight} stroke="#fff" strokeOpacity={0.23} strokeWidth={0.47} strokeLinecap="round" />
          <Path d={grainDark} stroke="#08234c" strokeOpacity={0.18} strokeWidth={0.36} strokeLinecap="round" />
          <Rect width={100} height={100} fill={`url(#shine${uid})`} />
          <Rect width={100} height={100} fill={`url(#shade${uid})`} />
          <Rect x={0.6} y={0.6} width={98.8} height={98.8} rx={radius} fill="none" stroke="#fff" strokeOpacity={0.08} />
        </G>
      </Svg>
      <View style={[styles.eyeOverlay, { top: spec.y * scale }]}>
        <Animated.View style={[styles.eyes, { gap: spec.gap * scale }, eyesMotion]}>
          <Animated.View style={leftEye}>{eye}</Animated.View>
          <Animated.View style={rightEye}>{eye}</Animated.View>
        </Animated.View>
      </View>
    </Animated.View>
  );

  if (!interactive) return orb;
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={Math.max(0, (44 - dimension) / 2)}
      onPressIn={() => {
        if (reduced) return;
        squashX.set(withSpring(1.08, motion.orbPress));
        squashY.set(withSpring(0.92, motion.orbPress));
      }}
      onPressOut={() => {
        if (reduced) return;
        squashX.set(withSpring(1, motion.orbRelease));
        squashY.set(withSpring(1, motion.orbRelease));
      }}
      onPress={() => { void haptics.light(); onPress?.(); }}
      style={styles.press}
    >
      {orb}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  press: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  orb: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  halo: { position: 'absolute' },
  eyeOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  eyes: { flexDirection: 'row', alignItems: 'center' },
});
